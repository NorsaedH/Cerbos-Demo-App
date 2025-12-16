import { keycloakClient } from "../keycloak/keycloak";
import logger from "../logger";

interface Role {
	id: string;
	name: string;
	// parentRole?: string;
	// permissions: {
	//   resource: string;
	//   allowedActions: string[];
	// }[];
}

interface RoleList {
	systemRoles: Role[];
	customRoles: Role[];
}

/**
 * Lists all roles available in the system, separated into system and custom roles
 * @param scope The scope to filter custom roles by
 * @returns Object containing system and custom roles
 */
export async function listRoles(scope: string): Promise<RoleList> {
	logger.debug(`Listing roles for scope: ${scope}`);

	try {
		const roles = await keycloakClient.getRoles();

		return {
			systemRoles: roles.filter((role) => !role.name.includes(`::`)),
			customRoles: roles.filter((role) => role.name.startsWith(`${scope}::`)),
		};
	} catch (error) {
		logger.error(error, `Failed to list roles for scope ${scope}:`);
		throw new Error(`Failed to list roles: ${(error as Error).message}`);
	}
}
