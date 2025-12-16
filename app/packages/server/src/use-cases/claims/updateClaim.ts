import type { ClaimUpdateRequest, IClaim } from "@cerbos-hub-demo/shared";
import { ClaimSchema } from "@cerbos-hub-demo/shared";
import type { Request } from "express";
import { serverChecks } from "../../audit-log";
import { AuthorizationError, cerbos, RESOURCE_KINDS } from "../../cerbos";
import { prisma, resetVectorStore } from "../../db";
import type { Prisma } from "../../generated/prisma/client";
import { mapClaim } from "../../mappers";
import { tracer } from "../../tracing";

export async function updateClaim(
	id: string,
	data: ClaimUpdateRequest,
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
		actions: ["update"],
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
		actions: ["update"],
	});
	span.end();

	serverChecks.push({
		ts: new Date(),
		location: "server",
		principalId: user.id,
		resourceKind: RESOURCE_KINDS.claim,
		scope: scope,
		resourceId: claim.id,
		action: "update",
		allowed: decision.isAllowed("update") || false,
	});

	if (!decision.isAllowed("update")) {
		throw new AuthorizationError("Permission denied");
	}

	const updateData: Prisma.ClaimUpdateInput = {};
	if (data.claimType !== undefined) updateData.claimType = data.claimType;
	if (data.amount !== undefined) updateData.amount = data.amount;
	if (data.region !== undefined) updateData.region = data.region;
	if (data.incidentDate !== undefined)
		updateData.incidentDate = new Date(data.incidentDate);

	const updatedClaim = await prisma.claim.update({
		where: { id },
		data: updateData,
		include: {
			owner: true,
			approvedBy: true,
		},
	});

	await resetVectorStore();

	return ClaimSchema.parse(mapClaim(updatedClaim));
}
