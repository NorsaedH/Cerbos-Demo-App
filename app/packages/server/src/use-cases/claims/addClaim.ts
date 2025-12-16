import type { ClaimCreateRequest, IClaim } from "@cerbos-hub-demo/shared";
import { ClaimSchema } from "@cerbos-hub-demo/shared";
import type { Request } from "express";
import { serverChecks } from "../../audit-log";
import { AuthorizationError, cerbos, RESOURCE_KINDS } from "../../cerbos";
import { prisma, resetVectorStore } from "../../db";
import { mapClaim } from "../../mappers";
import { tracer } from "../../tracing";

export async function addClaim(
	data: ClaimCreateRequest,
	user: Request["user"],
	scope: string,
): Promise<IClaim> {
	const span = tracer.startSpan("checkResource");
	span.setAttributes({
		principalId: user.id,
		principalRoles: user.roles,
		resourceKind: RESOURCE_KINDS.claim,
		resourceId: "new",
		actions: ["create"],
		scope: scope,
	});

	const decision = await cerbos.checkResource({
		principal: user,
		resource: {
			kind: RESOURCE_KINDS.claim,
			id: "new",
			scope: scope,
			attributes: {
				ownerId: user.id,
				claimType: data.claimType,
				amount: data.amount,
				incidentDate: new Date(data.incidentDate).toISOString(),
				status: "SUBMITTED",
			},
		},
		actions: ["create"],
	});
	span.end();

	serverChecks.push({
		ts: new Date(),
		location: "server",
		principalId: user.id,
		resourceKind: RESOURCE_KINDS.claim,
		scope: scope,
		resourceId: "new",
		action: "create",
		allowed: decision.isAllowed("create") || false,
	});

	if (!decision.isAllowed("create")) {
		throw new AuthorizationError("Permission denied");
	}

	const claim = await prisma.claim.create({
		data: {
			claimType: data.claimType,
			amount: data.amount,
			incidentDate: new Date(data.incidentDate),
			status: "SUBMITTED",
			region: user.attributes.region || "unknown",
			ownerId: user.id,
			scope: scope,
		},
		include: {
			owner: true,
			approvedBy: true,
		},
	});

	await resetVectorStore();

	return ClaimSchema.parse(mapClaim(claim));
}
