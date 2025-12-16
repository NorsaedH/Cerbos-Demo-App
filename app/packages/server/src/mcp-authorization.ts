import type { Request } from "express";

export interface AuthorizationResult {
	action: string;
	resource: string;
	allowed: boolean;
	userId: string;
	roles: string[];
}

export function formatAuthorizationHeader(result: AuthorizationResult): string {
	const status = result.allowed ? "✅ AUTHORIZED" : "❌ DENIED";
	const rolesList = result.roles.join(", ");

	return `**Authorization Check**: ${status}
- **User**: ${result.userId} (roles: ${rolesList})
- **Action**: ${result.action}
- **Resource**: ${result.resource}
- **Decision**: Access ${result.allowed ? "granted" : "denied"} by Cerbos policy

---`;
}

export function createAuthorizationResult(
	action: string,
	resource: string,
	user: Request["user"],
	allowed: boolean,
): AuthorizationResult {
	return {
		action,
		resource,
		allowed,
		userId: user.id,
		roles: user.roles,
	};
}
