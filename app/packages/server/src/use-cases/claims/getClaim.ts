import type { IClaimResponse } from "@cerbos-hub-demo/shared";
import { ClaimResponseSchema } from "@cerbos-hub-demo/shared";
import type { Request } from "express";
import { serverChecks } from "../../audit-log";
import { AuthorizationError, cerbos, RESOURCE_KINDS } from "../../cerbos";
import { prisma } from "../../db";
import { mapClaim } from "../../mappers";
import { tracer } from "../../tracing";

export async function getClaim(
	id: string,
	user: Request["user"],
	scope: string,
): Promise<IClaimResponse> {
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
		actions: ["view"],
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
		actions: ["view", "view:approver", "update", "delete", "approve"],
	});
	span.end();

	serverChecks.push({
		ts: new Date(),
		location: "server",
		principalId: user.id,
		resourceKind: RESOURCE_KINDS.claim,
		scope: scope,
		resourceId: claim.id,
		action: "view",
		allowed: decision.isAllowed("view") || false,
	});

	if (decision.isAllowed("view")) {
		const permissions = {
			canViewApprover: !!decision.isAllowed("view:approver"),
			canView: !!decision.isAllowed("view"),
			canEdit: !!decision.isAllowed("update"),
			canDelete: !!decision.isAllowed("delete"),
			canApprove: !!decision.isAllowed("approve"),
		};

		if (!decision.isAllowed("view:approver")) {
			return ClaimResponseSchema.parse({
				claim: mapClaim({ ...claim, approvedBy: null }),
				permissions,
			});
		}

		return ClaimResponseSchema.parse({ claim: mapClaim(claim), permissions });
	}

	throw new AuthorizationError("Permission denied");
}
