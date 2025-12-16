import { type Request, type Response, Router } from "express";
import logger from "./logger";
import { discoverOAuth2Metadata } from "./oauth2Discovery";

const router = Router();

const KEYCLOAK_BASE_URL = process.env.KEYCLOAK_BASE_URL;
const KEYCLOAK_APP_REALM = process.env.KEYCLOAK_APP_REALM;
const SERVER_BASE_URL =
	process.env.SERVER_BASE_URL ||
	`http://localhost:${process.env.SERVER_PORT || 9980}`;

interface ResourceServerMetadata {
	resource: string;
	authorization_servers?: string[];
	bearer_methods_supported?: string[];
	resource_documentation?: string;
	resource_signing_alg_values_supported?: string[];
	resource_encryption_alg_values_supported?: string[];
	resource_encryption_enc_values_supported?: string[];
	scopes_supported?: string[];
	resource_policy_uri?: string;
	resource_tos_uri?: string;
}

/**
 * OAuth 2.0 Authorization Server Metadata (RFC 8414)
 * This endpoint proxies the metadata from the actual authorization server (Keycloak)
 */
router.get(
	"/.well-known/oauth-authorization-server",
	async (_req: Request, res: Response) => {
		try {
			if (!KEYCLOAK_BASE_URL || !KEYCLOAK_APP_REALM) {
				logger.error(
					"Missing KEYCLOAK_BASE_URL or KEYCLOAK_APP_REALM environment variables",
				);
				return res.status(500).json({
					error: "server_error",
					error_description: "Authorization server configuration not available",
				});
			}

			const metadata = await discoverOAuth2Metadata(
				`${KEYCLOAK_BASE_URL}/realms/${KEYCLOAK_APP_REALM}`,
				KEYCLOAK_APP_REALM,
			);

			logger.info("Serving OAuth 2.0 authorization server metadata");
			return res.json(metadata);
		} catch (error) {
			logger.error(error, "Failed to fetch OAuth 2.0 metadata");
			return res.status(500).json({
				error: "server_error",
				error_description: "Failed to retrieve authorization server metadata",
			});
		}
	},
);

/**
 * OpenID Connect Discovery (OpenID Connect Discovery 1.0)
 * This endpoint proxies the OpenID Connect configuration from Keycloak
 */
router.get(
	"/.well-known/openid-configuration",
	async (_req: Request, res: Response) => {
		try {
			if (!KEYCLOAK_BASE_URL || !KEYCLOAK_APP_REALM) {
				logger.error(
					"Missing KEYCLOAK_BASE_URL or KEYCLOAK_APP_REALM environment variables",
				);
				return res.status(500).json({
					error: "server_error",
					error_description: "OpenID Connect configuration not available",
				});
			}

			const metadata = await discoverOAuth2Metadata(
				`${KEYCLOAK_BASE_URL}/realms/${KEYCLOAK_APP_REALM}`,
				KEYCLOAK_APP_REALM,
			);

			logger.info("Serving OpenID Connect discovery metadata");
			return res.json(metadata);
		} catch (error) {
			logger.error(error, "Failed to fetch OpenID Connect metadata");
			return res.status(500).json({
				error: "server_error",
				error_description: "Failed to retrieve OpenID Connect configuration",
			});
		}
	},
);

/**
 * OAuth 2.0 Protected Resource Metadata (RFC 9449)
 * This endpoint describes this server as a protected resource
 */
router.get(
	"/.well-known/oauth-protected-resource/*splat",
	async (_req: Request, res: Response) => {
		try {
			if (!KEYCLOAK_BASE_URL || !KEYCLOAK_APP_REALM) {
				logger.error(
					"Missing KEYCLOAK_BASE_URL or KEYCLOAK_APP_REALM environment variables",
				);
				return res.status(500).json({
					error: "server_error",
					error_description: "Resource server configuration not available",
				});
			}

			const resourceMetadata: ResourceServerMetadata = {
				resource: SERVER_BASE_URL,
				authorization_servers: [
					`${KEYCLOAK_BASE_URL}/realms/${KEYCLOAK_APP_REALM}`,
				],
				bearer_methods_supported: ["header"],
				scopes_supported: [
					"openid",
					"profile",
					"email",
					"organization:*",
					"offline_access",
				],
			};

			logger.info("Serving OAuth 2.0 protected resource metadata");
			return res.json(resourceMetadata);
		} catch (error) {
			logger.error(error, "Failed to generate resource metadata");
			return res.status(500).json({
				error: "server_error",
				error_description: "Failed to generate resource metadata",
			});
		}
	},
);

/**
 * WebFinger endpoint (RFC 7033)
 * Provides resource discovery
 */
router.get("/.well-known/webfinger", async (req: Request, res: Response) => {
	try {
		const resource = req.query.resource as string;
		const rel = req.query.rel as string | string[];

		if (!resource) {
			return res.status(400).json({
				error: "invalid_request",
				error_description: "Missing required parameter: resource",
			});
		}

		const response = {
			subject: resource,
			links: [
				{
					rel: "http://openid.net/specs/connect/1.0/issuer",
					href: `${KEYCLOAK_BASE_URL}/realms/${KEYCLOAK_APP_REALM}`,
				},
			],
		};

		if (
			!rel ||
			rel === "http://openid.net/specs/connect/1.0/issuer" ||
			(Array.isArray(rel) &&
				rel.includes("http://openid.net/specs/connect/1.0/issuer"))
		) {
			logger.info({ resource }, "Serving WebFinger response");
			return res.json(response);
		} else {
			return res.status(404).json({
				error: "not_found",
				error_description:
					"No information available for the requested relation type",
			});
		}
	} catch (error) {
		logger.error(error, "WebFinger request failed");
		return res.status(500).json({
			error: "server_error",
			error_description: "Failed to process WebFinger request",
		});
	}
});

/**
 * RFC 8615 - Change Password URL
 */
router.get("/.well-known/change-password", (_req: Request, res: Response) => {
	const changePasswordUrl = `${KEYCLOAK_BASE_URL}/realms/${KEYCLOAK_APP_REALM}/account/#/security/signing-in`;
	res.redirect(302, changePasswordUrl);
});

/**
 * Health check endpoint
 */
router.get("/.well-known/health", async (_req: Request, res: Response) => {
	try {
		// Check if we can reach the authorization server
		const metadata = await discoverOAuth2Metadata(
			`${KEYCLOAK_BASE_URL}/realms/${KEYCLOAK_APP_REALM as string}`,
			KEYCLOAK_APP_REALM as string,
		);

		return res.json({
			status: "healthy",
			timestamp: new Date().toISOString(),
			authorization_server: {
				issuer: metadata.issuer,
				reachable: true,
			},
		});
	} catch (error) {
		logger.error(error, "Health check failed");
		return res.status(503).json({
			status: "unhealthy",
			timestamp: new Date().toISOString(),
			authorization_server: {
				reachable: false,
				error: "Unable to reach authorization server",
			},
		});
	}
});

export default router;
