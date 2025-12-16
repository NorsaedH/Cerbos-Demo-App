import logger from "./logger";

interface OAuth2Metadata {
	issuer: string;
	authorization_endpoint: string;
	token_endpoint: string;
	jwks_uri: string;
	userinfo_endpoint?: string;
	revocation_endpoint?: string;
	introspection_endpoint?: string;
	end_session_endpoint?: string;
	registration_endpoint?: string;
	response_types_supported: string[];
	subject_types_supported: string[];
	id_token_signing_alg_values_supported: string[];
	scopes_supported?: string[];
	token_endpoint_auth_methods_supported?: string[];
	claims_supported?: string[];
	code_challenge_methods_supported?: string[];
	grant_types_supported?: string[];
	response_modes_supported?: string[];
	request_uri_parameter_supported?: boolean;
	request_parameter_supported?: boolean;
	token_endpoint_auth_signing_alg_values_supported?: string[];
	claims_parameter_supported?: boolean;
	claim_types_supported?: string[];
	claims_locales_supported?: string[];
	ui_locales_supported?: string[];
	service_documentation?: string;
	op_policy_uri?: string;
	op_tos_uri?: string;
}

let cachedMetadata: Record<string, OAuth2Metadata | null> = {};
let metadataFetchTime: number = 0;
const METADATA_CACHE_DURATION = 24 * 60 * 60 * 1000; // 24 hours

export async function discoverOAuth2Metadata(
	_baseUrl: string,
	realm: string,
): Promise<OAuth2Metadata> {
	const now = Date.now();

	if (
		cachedMetadata[realm] &&
		now - metadataFetchTime < METADATA_CACHE_DURATION
	) {
		logger.debug(`Using cached OAuth2 metadata for realm: ${realm}`);
		return cachedMetadata[realm] as OAuth2Metadata;
	}

	const keycloakBaseUrl = process.env.KEYCLOAK_BASE_URL;

	if (!keycloakBaseUrl) {
		throw new Error("KEYCLOAK_BASE_URL environment variables must be set");
	}

	const wellKnownUrl = `${keycloakBaseUrl}/realms/${realm}/.well-known/openid-configuration`;

	logger.info(`Fetching OAuth2 metadata from: ${wellKnownUrl}`);

	try {
		const response = await fetch(wellKnownUrl, {
			headers: {
				Accept: "application/json",
			},
		});

		if (!response.ok) {
			throw new Error(
				`Failed to fetch OAuth2 metadata: ${response.status} ${response.statusText}`,
			);
		}

		const metadata = (await response.json()) as OAuth2Metadata;

		if (!metadata.issuer) {
			throw new Error("Invalid OAuth2 metadata: missing issuer");
		}

		if (!metadata.jwks_uri) {
			throw new Error("Invalid OAuth2 metadata: missing jwks_uri");
		}

		cachedMetadata[realm] = metadata;
		metadataFetchTime = now;

		logger.info(
			{
				issuer: metadata.issuer,
				jwks_uri: metadata.jwks_uri,
				authorization_endpoint: metadata.authorization_endpoint,
				token_endpoint: metadata.token_endpoint,
			},
			"Successfully fetched OAuth2 metadata",
		);

		return metadata;
	} catch (error) {
		logger.error(error, "Failed to discover OAuth2 metadata");
		throw error;
	}
}

export function clearMetadataCache(): void {
	cachedMetadata = {};
	metadataFetchTime = 0;
	logger.debug("Cleared OAuth2 metadata cache");
}

export async function getJwksUri(realm: string): Promise<string> {
	const keycloakBaseUrl = process.env.KEYCLOAK_BASE_URL;

	if (!keycloakBaseUrl) {
		throw new Error("KEYCLOAK_BASE_URL  environment variables must be set");
	}

	const metadata = await discoverOAuth2Metadata(
		`${keycloakBaseUrl}/realms/${realm}`,
		realm,
	);
	return metadata.jwks_uri;
}

export async function getIssuer(realm: string): Promise<string> {
	const keycloakBaseUrl = process.env.KEYCLOAK_BASE_URL;

	if (!keycloakBaseUrl || !realm) {
		throw new Error("KEYCLOAK_BASE_URL environment variables must be set");
	}

	const metadata = await discoverOAuth2Metadata(
		`${keycloakBaseUrl}/realms/${realm}`,
		realm,
	);
	return metadata.issuer;
}

export async function getTokenEndpoint(keycloakRealm: string): Promise<string> {
	const keycloakBaseUrl = process.env.KEYCLOAK_BASE_URL;

	if (!keycloakBaseUrl || !keycloakRealm) {
		throw new Error("KEYCLOAK_BASE_URL environment variable must be set");
	}

	const metadata = await discoverOAuth2Metadata(
		`${keycloakBaseUrl}/realms/${keycloakRealm}`,
		keycloakRealm,
	);
	return metadata.token_endpoint;
}

export async function getIntrospectionEndpoint(
	keycloakRealm: string,
): Promise<string | undefined> {
	const keycloakBaseUrl = process.env.KEYCLOAK_BASE_URL;

	if (!keycloakBaseUrl || !keycloakRealm) {
		throw new Error("KEYCLOAK_BASE_URL environment variables must be set");
	}

	const metadata = await discoverOAuth2Metadata(
		`${keycloakBaseUrl}/realms/${keycloakRealm}`,
		keycloakRealm,
	);
	return metadata.introspection_endpoint;
}

export async function getUserInfoEndpoint(
	keycloakRealm: string,
): Promise<string | undefined> {
	const keycloakBaseUrl = process.env.KEYCLOAK_BASE_URL;

	if (!keycloakBaseUrl || !keycloakRealm) {
		throw new Error("KEYCLOAK_BASE_URL environment variables must be set");
	}

	const metadata = await discoverOAuth2Metadata(
		`${keycloakBaseUrl}/realms/${keycloakRealm}`,
		keycloakRealm,
	);
	return metadata.userinfo_endpoint;
}
