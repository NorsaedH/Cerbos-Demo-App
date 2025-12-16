import { cerbos } from "../cerbos";
import { cerbosStoreManager } from "../cerbos-store-client/cerbos-store";
import { keycloakClient } from "../keycloak/keycloak";
import logger from "../logger";

const SYNC_INTERVAL = 15000; // 15 seconds
let syncIntervalId: NodeJS.Timeout | null = null;

/**
 * Starts the periodic role synchronization between Keycloak and Cerbos
 */
export async function startRoleSync(): Promise<void> {
	// Skip role sync in test environment
	if (process.env.NODE_ENV === "test") {
		logger.info("Skipping role sync in test environment");
		return;
	}

	logger.info(`Starting role sync service with interval of ${SYNC_INTERVAL}ms`);

	// Clear any existing interval
	if (syncIntervalId) {
		clearInterval(syncIntervalId);
	}

	syncIntervalId = setInterval(async () => {
		try {
			await syncRoles();
		} catch (error) {
			logger.error(error, "Failed to sync roles:");
		}
	}, SYNC_INTERVAL);
}

/**
 * Stops the role synchronization service
 */
export function stopRoleSync(): void {
	if (syncIntervalId) {
		clearInterval(syncIntervalId);
		syncIntervalId = null;
		logger.info("Role sync service stopped");
	}
}

/**
 * Synchronizes roles between Keycloak and Cerbos by removing policies
 * for roles that no longer exist in Keycloak
 */
async function syncRoles(): Promise<void> {
	logger.info("Starting role synchronization");

	try {
		// Get all roles from Keycloak
		const keycloakRoles = await keycloakClient.getRoles();
		logger.info(`Retrieved ${keycloakRoles.length} roles from Keycloak`);

		// Get all role policy files from Cerbos
		const { policies } = await cerbos.inspectPolicies({});

		const cerbosRoles = extractCerbosRoles(policies);
		logger.info(`Found ${cerbosRoles.length} roles in Cerbos policies`);

		// Find roles that need to be removed
		const rolesToRemove = findRolesToRemove(cerbosRoles, keycloakRoles);
		logger.info(`Found ${rolesToRemove.length} roles to remove`);

		if (rolesToRemove.length > 0) {
			// Remove role policies that no longer exist in Keycloak
			await removeRolePolicies(rolesToRemove);
		}
	} catch (error) {
		logger.error(error, "Role synchronization failed:");
		throw error;
	}
}

/**
 * Extracts role identifiers from Cerbos policies
 */
function extractCerbosRoles(policies: Record<string, unknown>): string[] {
	return Object.keys(policies).filter(
		(policy) =>
			policy.startsWith("role.") &&
			policy.includes("/") &&
			!policy.includes("FIXTURE_TENANT"),
	);
}

/**
 * Finds roles that exist in Cerbos but not in Keycloak
 */
function findRolesToRemove(
	cerbosRoles: string[],
	keycloakRoles: { name: string; id: string }[],
): string[] {
	return cerbosRoles.filter((role) => {
		return !keycloakRoles.some((keycloakRole) => {
			const [keycloakScope, keycloakRoleName] = keycloakRole.name.split("::");
			const [cerbosRoleNameWithPrefix, cerbosScope] = role
				.replace("role.", "")
				.split("/");
			return (
				keycloakRoleName ===
					cerbosRoleNameWithPrefix?.replace(`${cerbosScope}::`, "") &&
				keycloakScope === cerbosScope &&
				cerbosScope !== "FIXTURE_TENANT"
			);
		});
	});
}

/**
 * Removes policy files for roles that no longer exist
 */
async function removeRolePolicies(rolesToRemove: string[]): Promise<void> {
	const paths: string[] = rolesToRemove.map((role) => {
		const parts = role.replace("role.", "").split("/");
		const rolename = parts[0] || "";
		const scope = parts[1] || "";
		return `tenants/${scope}/${rolename.replace(`${scope}::`, "")}.yaml`;
	});
	await cerbosStoreManager.removeRolePolicies(paths);
}
