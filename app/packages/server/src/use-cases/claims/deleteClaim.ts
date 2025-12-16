import type { IClaim } from "@cerbos-hub-demo/shared";
import { ClaimSchema } from "@cerbos-hub-demo/shared";
import type { Request } from "express";
import { serverChecks } from "../../audit-log";
import { AuthorizationError, cerbos, RESOURCE_KINDS } from "../../cerbos";
import { prisma, resetVectorStore } from "../../db";
import { mapClaim } from "../../mappers";
import { tracer } from "../../tracing";

export async function deleteClaim(
	id: string,
	user: Request["user"],
	scope: string,
): Promise<IClaim> {
	const claim = await prisma.claim.findUnique({
		where: { id },
		include: {
			owner: true,
			approvedBy: true,
		},
	});

	if (!claim) {
		throw new Error("Claim not found");
	}

	const span = tracer.startSpan("checkResource");
	span.setAttributes({
		principalId: user.id,
		principalRoles: user.roles,
		resourceKind: RESOURCE_KINDS.claim,
		resourceId: claim.id,
		actions: ["delete"],
		scope: scope,
	});

	const decision = await cerbos.checkResource({
		principal: user,
		resource: {
			kind: RESOURCE_KINDS.claim,
			id: claim.id,
			scope: scope,
			attributes: {
				ownerId: claim.ownerId,
				claimType: claim.claimType,
				amount: claim.amount,
				incidentDate: claim.incidentDate.toISOString(),
				status: claim.status,
				region: claim.region,
			},
		},
		actions: ["delete"],
	});
	span.end();

	serverChecks.push({
		ts: new Date(),
		location: "server",
		principalId: user.id,
		resourceKind: RESOURCE_KINDS.claim,
		scope: scope,
		resourceId: claim.id,
		action: "delete",
		allowed: decision.isAllowed("delete") || false,
	});

	if (!decision.isAllowed("delete")) {
		throw new AuthorizationError("Permission denied");
	}

	const deletedClaim = await prisma.claim.delete({
		where: { id },
		include: {
			owner: true,
			approvedBy: true,
		},
	});

	await resetVectorStore();

	return ClaimSchema.parse(mapClaim(deletedClaim));
}
