import * as dotenv from "dotenv";
import logger from "../logger";
import { getTokenEndpoint } from "../oauth2Discovery";

dotenv.config();

const KEYCLOAK_BASE_URL = process.env.KEYCLOAK_BASE_URL as string; // e.g., "http://localhost:8080"
const MASTER_REALM = process.env.KEYCLOAK_MASTER_REALM as string; // e.g., "master"
const MASTER_CLIENT_ID = process.env.KEYCLOAK_MASTER_CLIENT_ID as string; // e.g., "admin-cli"
const APP_REALM = process.env.KEYCLOAK_APP_REALM as string; // e.g., "cerbfinance"
const APP_CLIENT_ID = process.env.KEYCLOAK_APP_CLIENT_ID as string; // e.g., "webapp"

if (
	!KEYCLOAK_BASE_URL ||
	!MASTER_REALM ||
	!MASTER_CLIENT_ID ||
	!APP_REALM ||
	!APP_CLIENT_ID
) {
	throw new Error("Missing Keycloak configuration");
}

interface TokenResponse {
	access_token: string;
	refresh_token: string;
	expires_in: number;
}

class KeycloakClient {
	private accessToken: string | null = null;
	private refreshToken: string | null = null;
	private expiresAt: number | null = null;
	private username: string | null = null;
	private password: string | null = null;
	private clientUid: string | null = null;

	constructor(
		private baseUrl: string,
		private masterRealm: string,
		private masterClientId: string,
		private appRealm: string,
		private appClientId: string,
	) {}

	private async requestToken(params: URLSearchParams): Promise<TokenResponse> {
		const tokenEndpoint = await getTokenEndpoint(this.masterRealm);
		const response = await fetch(
			tokenEndpoint.replace("http://localhost:8080", KEYCLOAK_BASE_URL),
			{
				method: "POST",
				headers: { "Content-Type": "application/x-www-form-urlencoded" },
				body: params,
			},
		);

		if (!response.ok) {
			throw new Error(`Token request failed: ${response.statusText}`);
		}

		return response.json() as unknown as TokenResponse;
	}

	public async authenticate(
		username: string,
		password: string,
	): Promise<string> {
		this.username = username;
		this.password = password;
		const params = new URLSearchParams({
			grant_type: "password",
			client_id: this.masterClientId,
			username,
			password,
		});

		const tokenData = await this.requestToken(params);
		this.updateTokenData(tokenData);

		if (!this.accessToken) {
			throw new Error("Authentication succeeded without access token");
		}

		logger.info("Authenticated successfully.");
		return this.accessToken;
	}

	private async refreshTokenRequest(): Promise<string> {
		if (!this.refreshToken) {
			logger.info("No refresh token available, re-authenticating...");
			if (!this.username || !this.password) {
				throw new Error("Missing credentials for re-authentication");
			}
			return this.authenticate(this.username, this.password);
		}

		const params = new URLSearchParams({
			grant_type: "refresh_token",
			client_id: this.masterClientId,
			refresh_token: this.refreshToken,
		});

		try {
			const tokenData = await this.requestToken(params);
			this.updateTokenData(tokenData);
			if (!this.accessToken) {
				throw new Error("Token refresh completed without access token");
			}
			logger.info("Token refreshed successfully.");
			return this.accessToken;
		} catch (_error) {
			logger.error("Token refresh failed, re-authenticating...");
			if (!this.username || !this.password) {
				throw new Error("Missing credentials for re-authentication");
			}
			return this.authenticate(this.username, this.password);
		}
	}

	private updateTokenData(data: TokenResponse) {
		this.accessToken = data.access_token;
		this.refreshToken = data.refresh_token;
		this.expiresAt = Date.now() + data.expires_in * 1000;
	}

	private async getAccessToken(): Promise<string> {
		if (!this.accessToken || !this.expiresAt || Date.now() >= this.expiresAt) {
			logger.info("Access token expired, refreshing...");
			return this.refreshTokenRequest();
		}
		return this.accessToken;
	}

	private async getClientIdByName(): Promise<string> {
		if (this.clientUid) {
			return this.clientUid;
		}
		try {
			const token = await this.getAccessToken();
			const url = `${this.baseUrl}/admin/realms/${this.appRealm}/clients?clientId=${this.appClientId}`;

			const response = await fetch(url, {
				method: "GET",
				headers: { Authorization: `Bearer ${token}` },
			});

			if (!response.ok) {
				throw new Error(`Failed to fetch realms: ${response.statusText}`);
			}

			const clients = (await response.json()) as unknown as Array<{
				id: string;
			}>;
			if (clients.length !== 1 || !clients[0]) {
				throw new Error(
					`Client ${this.appClientId} not found in realm ${this.appRealm}`,
				);
			}
			this.clientUid = clients[0].id;
			return this.clientUid;
		} catch (error) {
			logger.error(error);
			throw error;
		}
	}

	public async getRoles(): Promise<
		{
			name: string;
			id: string;
		}[]
	> {
		try {
			const token = await this.getAccessToken();
			const clientId = await this.getClientIdByName();
			const url = `${this.baseUrl}/admin/realms/${this.appRealm}/clients/${clientId}/roles`;

			const response = await fetch(url, {
				method: "GET",
				headers: { Authorization: `Bearer ${token}` },
			});

			if (!response.ok) {
				throw new Error(`Failed to fetch roles: ${response.statusText}`);
			}

			const roles = (await response.json()) as unknown as Array<{
				name: string;
				id: string;
			}>;
			return roles.map((role) => {
				return { name: role.name, id: role.id };
			});
		} catch (error) {
			logger.error(error);
			throw error;
		}
	}

	public async createRole(role: string): Promise<void> {
		try {
			const token = await this.getAccessToken();
			const clientId = await this.getClientIdByName();
			const url = `${this.baseUrl}/admin/realms/${this.appRealm}/clients/${clientId}/roles`;

			const response = await fetch(url, {
				method: "POST",
				headers: {
					Authorization: `Bearer ${token}`,
					"Content-Type": "application/json",
				},
				body: JSON.stringify({ name: role }),
			});

			if (!response.ok) {
				throw new Error(`Failed to create role: ${response.statusText}`);
			}
		} catch (error) {
			logger.error(error);
			throw error;
		}
	}

	public async getUserRoles(
		userId: string,
	): Promise<{ id: string; name: string }[]> {
		try {
			const token = await this.getAccessToken();
			const clientUid = await this.getClientIdByName();
			const url = `${this.baseUrl}/admin/realms/${this.appRealm}/users/${userId}/role-mappings/clients/${clientUid}`;

			const response = await fetch(url, {
				method: "GET",
				headers: { Authorization: `Bearer ${token}` },
			});

			if (!response.ok) {
				throw new Error(`Failed to fetch roles: ${response.statusText}`);
			}

			const roles = (await response.json()) as unknown as Array<{
				name: string;
				id: string;
			}>;
			return roles.map((role) => {
				return {
					name: role.name,
					id: role.id,
				};
			});
		} catch (error) {
			logger.error(error);
			throw error;
		}
	}

	public async addUserRoles(
		userId: string,
		roles: {
			name: string;
			id: string;
		}[],
	): Promise<void> {
		try {
			const token = await this.getAccessToken();
			const clientUid = await this.getClientIdByName();
			const url = `${this.baseUrl}/admin/realms/${this.appRealm}/users/${userId}/role-mappings/clients/${clientUid}`;

			const response = await fetch(url, {
				method: "POST",
				headers: {
					Authorization: `Bearer ${token}`,
					"Content-Type": "application/json",
				},
				body: JSON.stringify(roles),
			});

			if (!response.ok) {
				throw new Error(`Failed to add roles: ${response.statusText}`);
			}
		} catch (error) {
			logger.error(error);
			throw error;
		}
	}

	public async removeUserRoles(
		userId: string,
		roles: {
			name: string;
			id: string;
		}[],
	): Promise<void> {
		try {
			const token = await this.getAccessToken();
			const clientUid = await this.getClientIdByName();
			const url = `${this.baseUrl}/admin/realms/${this.appRealm}/users/${userId}/role-mappings/clients/${clientUid}`;

			const response = await fetch(url, {
				method: "DELETE",
				headers: {
					Authorization: `Bearer ${token}`,
					"Content-Type": "application/json",
				},
				body: JSON.stringify(roles),
			});

			if (!response.ok) {
				throw new Error(`Failed to remove roles: ${response.statusText}`);
			}
		} catch (error) {
			logger.error(error);
			throw error;
		}
	}

	public async getUsersWithRoles(orgId: string): Promise<
		Array<{
			id: string;
			username: string;
			firstName: string;
			lastName: string;
			email: string;
			roles: { id: string; name: string }[];
		}>
	> {
		try {
			const token = await this.getAccessToken();
			const url = `${this.baseUrl}/admin/realms/${this.appRealm}/organizations/${orgId}/members?max=1000`;

			const response = await fetch(url, {
				method: "GET",
				headers: { Authorization: `Bearer ${token}` },
			});

			if (!response.ok) {
				throw new Error(`Failed to fetch users: ${response.statusText}`);
			}

			const users = (await response.json()) as Array<{
				id: string;
				username: string;
				firstName: string;
				lastName: string;
				email: string;
			}>;

			// Fetch roles for each user
			const usersWithRoles = await Promise.all(
				users.map(async (user) => {
					const roles = await this.getUserRoles(user.id);
					return {
						...user,
						roles,
					};
				}),
			);

			return usersWithRoles;
		} catch (error) {
			logger.error(error);
			throw error;
		}
	}

	public async deleteRole(roleId: string): Promise<void> {
		try {
			const token = await this.getAccessToken();
			const url = `${this.baseUrl}/admin/realms/${this.appRealm}/roles-by-id/${roleId}`;

			logger.info(`Deleting role ${roleId}`);
			logger.info(`URL: ${url}`);
			const response = await fetch(url, {
				method: "DELETE",
				headers: {
					Authorization: `Bearer ${token}`,
					"Content-Type": "application/json",
				},
				body: JSON.stringify({}),
			});

			if (!response.ok) {
				throw new Error(`Failed to delete role: ${response.statusText}`);
			}
		} catch (error) {
			logger.error(error);
			throw error;
		}
	}
}

// Initialize Keycloak client
export const keycloakClient = new KeycloakClient(
	KEYCLOAK_BASE_URL,
	MASTER_REALM,
	MASTER_CLIENT_ID,
	APP_REALM,
	APP_CLIENT_ID,
);
