import { Router } from "express";
import { serverChecks } from "./audit-log";
import { cerbos, RESOURCE_KINDS } from "./cerbos";
import { keycloakClient } from "./keycloak/keycloak";
import addRole from "./role-management/add-role";
import { getResourceActions } from "./role-management/get-resource-actions";
import { listRoles } from "./role-management/list-roles";

const router = Router();

router.get("/users", async (req, res) => {
	const allowed = await cerbos.checkResource({
		principal: req.user,
		resource: {
			kind: "app::users",
			id: "view",
		},
		actions: ["view"],
	});

	serverChecks.push({
		ts: new Date(),
		location: "server",
		principalId: req.user.id,
		resourceKind: RESOURCE_KINDS.users,
		resourceId: "LIST",
		action: "view",
		allowed: allowed.isAllowed("view") || false,
		scope: req.scope,
	});

	if (!allowed.isAllowed("view")) {
		res.status(403).json({ message: "Not allowed" });
		return;
	}

	const users = await keycloakClient.getUsersWithRoles(
		req.query.orgId as string,
	);

	res.json(users);
});

router.post("/create-role", async (req, res) => {
	try {
		const allowed = await cerbos.checkResource({
			principal: req.user,
			resource: {
				kind: "app::users",
				id: "create-role",
			},
			actions: ["create-role"],
		});

		serverChecks.push({
			ts: new Date(),
			location: "server",
			principalId: req.user.id,
			resourceKind: RESOURCE_KINDS.users,
			resourceId: "NEW_ROLE",
			action: "create-role",
			allowed: allowed.isAllowed("create-role") || false,
			scope: req.scope,
		});

		if (!allowed.isAllowed("create-role")) {
			res.status(403).json({ message: "Not allowed" });
			return;
		}

		const result = await addRole(req.scope, req.body);
		res.json(result);
	} catch (error) {
		console.error("Error creating role");
		console.error(error);
		res.status(500).json({ message: "Internal server error" });
	}
});

router.get("/list-roles", async (req, res) => {
	const roles = await listRoles(req.scope);
	res.json(roles);
});

router.get("/get-resource-actions", async (_req, res) => {
	const roles = await getResourceActions();
	res.json(roles);
});

router.post<
	Record<string, never>,
	{ message: string },
	{
		userId: string;
		roles: { id: string; name: string }[];
	}
>("/assign-roles", async (req, res) => {
	const allowed = await cerbos.checkResource({
		principal: req.user,
		resource: {
			kind: "app::users",
			id: "assign-role",
			attr: {
				userId: req.body.userId,
				roles: req.body.roles.map((r) => r.id),
			},
		},
		actions: ["assign-role"],
	});

	serverChecks.push({
		ts: new Date(),
		location: "server",
		principalId: req.user.id,
		resourceKind: RESOURCE_KINDS.users,
		resourceId: "NEW_ROLE",
		action: "assign-role",
		allowed: allowed.isAllowed("assign-role") || false,
		scope: req.scope,
	});

	if (!allowed.isAllowed("assign-role")) {
		res.status(403).json({ message: "Not allowed" });
		return;
	}

	const currentRoles = await keycloakClient.getUserRoles(req.body.userId);
	const rolesToAssign = req.body.roles.filter(
		(role) => !currentRoles.find((r) => r.id === role.id),
	);

	const rolesToRemove = currentRoles.filter(
		(role) => !req.body.roles.find((r) => r.id === role.id),
	);

	await keycloakClient.addUserRoles(req.body.userId, rolesToAssign);
	await keycloakClient.removeUserRoles(req.body.userId, rolesToRemove);

	res.json({ message: "Roles assigned" });
	return;
});

export default router;
