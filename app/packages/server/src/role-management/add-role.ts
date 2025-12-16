import { convert } from "@catalystic/json-to-yaml";
import type { RolePolicy, RoleRule } from "@cerbos/core";
import { cerbos } from "../cerbos";
import { cerbosStoreManager } from "../cerbos-store-client/cerbos-store";
import { keycloakClient } from "../keycloak/keycloak";
import logger from "../logger";

interface AddRoleInput {
	role: string;
	parentRole: string;
	permissions: Record<
		string,
		Record<string, { allowed: boolean; condition?: string }>
	>;
}

/**
 * Adds a new role to both Cerbos and Key
 * cloak
 * @param options Role configuration options
 * @returns The created role details
 */
async function addRole(
	scope: string,
	{ role, parentRole, permissions }: AddRoleInput,
) {
	logger.info(`Adding role "${scope}::${role}" to scope "${scope}"`);

	try {
		// Validate inputs
		if (!scope || !role || !parentRole) {
			throw new Error("Missing required fields: scope, role, or parentRole");
		}

		const { policies } = await cerbos.inspectPolicies({});

		// Check if the role already exists in the given scope
		const roleExists = Object.keys(policies).some(
			(policy) => policy === `role.${scope}::${role}/${scope}`,
		);

		if (roleExists) {
			throw new Error(
				`Role "${scope}::${role}" already exists in scope "${scope}"`,
			);
		}

		// Generate the role policy YAML content
		const rolePolicy = generateRolePolicyYAML(
			role,
			scope,
			parentRole,
			permissions,
		);

		await cerbosStoreManager.addRolePolicy(
			rolePolicy,
			`tenants/${scope}/${role}.yaml`,
		);

		// Add role to Keycloak
		await keycloakClient.createRole(`${scope}::${role}`);

		// Return the role and permissions
		return {
			role,
			scope,
			parentRole,
			permissions,
		};
	} catch (error) {
		logger.error(
			`Failed to add role "${scope}::${role}" to scope "${scope}": ${
				(error as Error).message
			}`,
		);
		throw error;
	}
}

/**
 * Generates YAML content for the role policy
 */
function generateRolePolicyYAML(
	role: string,
	scope: string,
	parentRole: string,
	permissions: AddRoleInput["permissions"],
): string {
	const rules: RoleRule[] = [];

	// Iterate over permissions and create rules
	Object.entries(permissions).forEach(([resource, actions]) => {
		Object.entries(actions).forEach(([action, details]) => {
			if (details.allowed) {
				const rule: RoleRule = {
					resource,
					allowActions: [action],
				};
				if (details.condition) {
					rule.condition = {
						match: {
							expr: details.condition,
						},
					};
				}
				rules.push(rule);
			}
		});
	});
	rules.push({
		resource:"gateway::route",
		allowActions: ["GET", "POST", "PUT", "DELETE", "PATCH", "HEAD", "OPTIONS"],
	});

	const policy: RolePolicy = {
		apiVersion: "api.cerbos.dev/v1",
		rolePolicy: {
			role: `${scope}::${role}`,
			scope,
			parentRoles: [parentRole],
			rules,
		},
	};

	return `# yaml-language-server: $schema=https://api.cerbos.dev/latest/cerbos/policy/v1/Policy.schema.json
---
${convert(policy)}`;
}

export default addRole;
