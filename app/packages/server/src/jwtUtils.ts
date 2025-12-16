import {
	InsufficientScopeError,
	InvalidTokenError,
	OAuthError,
	ServerError,
} from "@modelcontextprotocol/sdk/server/auth/errors.js";
import type { NextFunction, Request, Response } from "express";
import {
	createRemoteJWKSet,
	type JWTPayload,
	type JWTVerifyGetKey,
	errors as joseErrors,
	jwtVerify,
} from "jose";
import { prisma } from "./db";
import logger from "./logger";
import { getIssuer, getJwksUri } from "./oauth2Discovery";

const KEYCLOAK_BASE_URL = process.env.KEYCLOAK_BASE_URL;
const KEYCLOAK_APP_REALM = process.env.KEYCLOAK_APP_REALM;
const JWT_CLOCK_TOLERANCE = 60;
const JWT_AUDIENCE = "account";
const LOCALHOST_REPLACEMENT = "http://localhost:8080";

if (!KEYCLOAK_BASE_URL || !KEYCLOAK_APP_REALM) {
	throw new Error(
		"KEYCLOAK_BASE_URL and KEYCLOAK_APP_REALM environment variables must be set",
	);
}

let getJsonWebKeySet: JWTVerifyGetKey | null = null;
let currentJwksUri: string | null = null;
let currentIssuer: string | null = null;

const parseBearerToken = (req: Request): string | null => {
	const authHeader = req.headers.authorization;
	if (!authHeader || typeof authHeader !== "string") {
		return null;
	}
	const [type, token] = authHeader.split(" ");
	return type === "Bearer" && token && token.length > 0 ? token : null;
};

interface OrganizationDetails {
	displayName: string[];
	id: string;
}

interface JWTPayloadExtended extends JWTPayload {
	roles: Record<string, string[]>;
	department: string;
	region: string;
	name: string;
	organization?: Record<string, OrganizationDetails>[];
	preferred_username: string;
	azp?: string;
}

interface UserInfo {
	id: string;
	roles: string[];
	attributes: {
		department: string;
		region: string;
		name: string;
		organizations: string[];
	};
}

declare global {
	namespace Express {
		interface Request {
			payload: JWTPayloadExtended;
			scope: string;
			token: string;
			user: UserInfo;
		}
	}
}

async function ensureJWKSInitialized(realm: string): Promise<void> {
	const jwksUri = await getJwksUri(realm);
	const issuer = await getIssuer(realm);

	if (!getJsonWebKeySet || jwksUri !== currentJwksUri) {
		const normalizedUri = jwksUri.replace(
			LOCALHOST_REPLACEMENT,
			KEYCLOAK_BASE_URL as string,
		);
		getJsonWebKeySet = createRemoteJWKSet(new URL(normalizedUri));
		currentJwksUri = jwksUri;
		currentIssuer = issuer;
		logger.info(
			{
				jwksUri,
				issuer,
			},
			"Updated JWKS endpoint from OAuth2 discovery",
		);
	}
}

async function verifyAndDecodeToken(
	token: string,
	realm: string,
): Promise<JWTPayloadExtended> {
	await ensureJWKSInitialized(realm);

	const issuer = currentIssuer || (await getIssuer(realm));

	if (!getJsonWebKeySet) {
		throw new Error("JWKS not initialized");
	}

	const { payload } = await jwtVerify<JWTPayloadExtended>(
		token,
		getJsonWebKeySet,
		{
			issuer,
			audience: JWT_AUDIENCE,
			clockTolerance: JWT_CLOCK_TOLERANCE,
		},
	);

	return payload;
}

async function processUserFromPayload(
	payload: JWTPayloadExtended,
): Promise<UserInfo> {
	if (!payload.preferred_username || !payload.name) {
		throw new Error("Missing required user information in JWT payload");
	}

	const user = await prisma.user.upsert({
		where: { id: payload.preferred_username },
		create: { id: payload.preferred_username, name: payload.name },
		update: { name: payload.name },
	});

	const organizationMemberships = Object.entries(
		payload.organization?.[0] || {},
	)
		.filter(([, details]) => details?.id && details?.displayName?.length > 0)
		.map(([alias, details]) => ({
			id: details.id,
			alias,
			displayName: details.displayName[0] || "",
		}))
		.map((o) => o.alias);

	return {
		id: user.id,
		roles: (payload.azp && payload.roles?.[payload.azp]) || [],
		attributes: {
			department: payload.department || "",
			region: payload.region || "",
			name: user.name,
			organizations: organizationMemberships,
		},
	};
}

export const verifyJwtMiddleware = async (
	req: Request,
	res: Response,
	next: NextFunction,
) => {
	try {
		if (req.path.startsWith("/_/")) {
			return next();
		}

		const authHeader = req.headers.authorization;

		if (!authHeader || typeof authHeader !== "string") {
			return await sendUnauthorized(res);
		}

		if (!authHeader.startsWith("Bearer ")) {
			return await sendUnauthorized(
				res,
				OAuth2Error.INVALID_REQUEST,
				"Authorization header must use Bearer scheme",
			);
		}

		const token = parseBearerToken(req);
		if (!token) {
			return await sendUnauthorized(
				res,
				OAuth2Error.INVALID_TOKEN,
				"Invalid or missing token",
			);
		}

		req.token = token;

		const payload = await verifyAndDecodeToken(token, KEYCLOAK_APP_REALM);
		const user = await processUserFromPayload(payload);

		req.payload = payload;
		req.user = user;
		req.scope = (req.headers["x-organization"] as string) || "";

		next();
	} catch (error) {
		logger.error(
			{
				path: req.path,
				method: req.method,
				error: error instanceof Error ? error.message : "Unknown error",
			},
			"JWT verification failed",
		);

		if (error instanceof joseErrors.JWTExpired) {
			return await sendUnauthorized(
				res,
				OAuth2Error.INVALID_TOKEN,
				"Token has expired",
			);
		}

		if (error instanceof joseErrors.JWTInvalid) {
			return await sendUnauthorized(
				res,
				OAuth2Error.INVALID_TOKEN,
				"Token is invalid",
			);
		}

		if (error instanceof joseErrors.JWTClaimValidationFailed) {
			return await sendUnauthorized(
				res,
				OAuth2Error.INVALID_TOKEN,
				"Token validation failed",
			);
		}

		return await sendUnauthorized(
			res,
			OAuth2Error.INVALID_TOKEN,
			"Authentication failed",
		);
	}
};

function buildWWWAuthenticateHeader(
	error: OAuthError,
	resourceMetadataUrl: string,
): string {
	const errorDescription = error.message.replace(/"/g, '\\"');
	return resourceMetadataUrl
		? `Bearer error="${error.errorCode}", error_description="${errorDescription}", resource_metadata="${resourceMetadataUrl}"`
		: `Bearer error="${error.errorCode}", error_description="${errorDescription}"`;
}

export const verifyMCPJwtMiddleware = async (
	req: Request,
	res: Response,
	next: NextFunction,
) => {
	try {
		const token = parseBearerToken(req);
		if (!token) {
			throw new InvalidTokenError("Missing or invalid Authorization header");
		}

		req.token = token;

		const payload = await verifyAndDecodeToken(token, KEYCLOAK_APP_REALM);
		const user = await processUserFromPayload(payload);

		req.payload = payload;
		req.user = user;
		req.scope = (req.headers["x-organization"] as string) || "";

		return next();
	} catch (error) {
		logger.error(
			{
				path: req.path,
				method: req.method,
				error: error instanceof Error ? error.message : "Unknown error",
			},
			"MCP JWT verification failed",
		);

		const SERVER_BASE_URL =
			process.env.SERVER_BASE_URL ||
			`http://localhost:${process.env.SERVER_PORT || 9980}`;
		const resourceMetadataUrl = `${SERVER_BASE_URL}/.well-known/oauth-protected-resource`;

		if (error instanceof joseErrors.JWTExpired) {
			const tokenError = new InvalidTokenError("Token has expired");
			const wwwAuthValue = buildWWWAuthenticateHeader(
				tokenError,
				resourceMetadataUrl,
			);
			res.set("WWW-Authenticate", wwwAuthValue);
			return res.status(401).json(tokenError.toResponseObject());
		}

		if (
			error instanceof joseErrors.JWTInvalid ||
			error instanceof joseErrors.JWTClaimValidationFailed
		) {
			const tokenError = new InvalidTokenError("Invalid token");
			const wwwAuthValue = buildWWWAuthenticateHeader(
				tokenError,
				resourceMetadataUrl,
			);
			res.set("WWW-Authenticate", wwwAuthValue);
			return res.status(401).json(tokenError.toResponseObject());
		}

		if (error instanceof InvalidTokenError) {
			const wwwAuthValue = buildWWWAuthenticateHeader(
				error,
				resourceMetadataUrl,
			);
			res.set("WWW-Authenticate", wwwAuthValue);
			return res.status(401).json(error.toResponseObject());
		}

		if (error instanceof InsufficientScopeError) {
			const wwwAuthValue = buildWWWAuthenticateHeader(
				error,
				resourceMetadataUrl,
			);
			res.set("WWW-Authenticate", wwwAuthValue);
			return res.status(403).json(error.toResponseObject());
		}

		if (error instanceof ServerError) {
			return res.status(500).json(error.toResponseObject());
		}

		if (error instanceof OAuthError) {
			return res.status(400).json(error.toResponseObject());
		}

		const serverError = new ServerError("Internal Server Error");
		return res.status(500).json(serverError.toResponseObject());
	}
};

enum OAuth2Error {
	INVALID_REQUEST = "invalid_request",
	INVALID_TOKEN = "invalid_token",
	INSUFFICIENT_SCOPE = "insufficient_scope",
}

async function getAuthorizationServerMetadataUri(): Promise<string> {
	return `${KEYCLOAK_BASE_URL}/realms/${KEYCLOAK_APP_REALM}/.well-known/openid-configuration`;
}

async function sendUnauthorized(
	res: Response,
	error?: OAuth2Error,
	errorDescription?: string,
	errorUri?: string,
): Promise<Response> {
	const asUri = await getAuthorizationServerMetadataUri();

	const wwwAuthenticateParts = [
		`Bearer realm="${KEYCLOAK_APP_REALM}"`,
		`as_uri="${asUri}"`,
	];

	if (error) {
		wwwAuthenticateParts.push(`error="${error}"`);
	}

	if (errorDescription) {
		const escapedDescription = errorDescription.replace(/"/g, '\\"');
		wwwAuthenticateParts.push(`error_description="${escapedDescription}"`);
	}

	if (errorUri) {
		wwwAuthenticateParts.push(`error_uri="${errorUri}"`);
	}

	return res
		.status(401)
		.header("WWW-Authenticate", wwwAuthenticateParts.join(", "))
		.json({
			error: error || "unauthorized",
			error_description: errorDescription || "Authentication required",
		});
}
