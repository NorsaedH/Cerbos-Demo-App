import { PlanKind, queryPlanToPrisma } from "@cerbos/orm-prisma";
import type { IClaim } from "@cerbos-hub-demo/shared";
import { ClaimSchema } from "@cerbos-hub-demo/shared";
import type { Request } from "express";
import { serverChecks } from "../../audit-log";
import { cerbos, RESOURCE_KINDS } from "../../cerbos";
import { prisma } from "../../db";
import { mapClaim } from "../../mappers";
import { tracer } from "../../tracing";

export async function getClaims({
	user,
	scope,
	status,
}: {
	scope: string;
	user: Request["user"];
	status?: "SUBMITTED" | "UNDER_REVIEW" | "APPROVED" | "REJECTED";
}): Promise<IClaim[]> {
	const span = tracer.startSpan("planResources");
	span.setAttributes({
		principalId: user.id,
		principalRoles: user.roles,
		resourceKind: RESOURCE_KINDS.claim,
		action: "view",
		scope: scope,
	});

	const queryPlan = await cerbos.planResources({
		principal: user,
		resource: { kind: RESOURCE_KINDS.claim, scope: scope },
		action: "view",
	});
	span.end();

	serverChecks.push({
		ts: new Date(),
		location: "server",
		principalId: user.id,
		resourceKind: RESOURCE_KINDS.claim,
		scope: scope,
		resourceId: "*",
		action: "view",
		allowed: queryPlan.kind !== PlanKind.ALWAYS_DENIED,
	});

	const filters = queryPlanToPrisma({
		queryPlan: queryPlan,
		mapper: {
			"request.resource.attr.ownerId": {
				field: "ownerId",
			},
			"request.resource.attr.claimType": {
				field: "claimType",
			},
			"request.resource.attr.region": {
				field: "region",
			},
			"request.resource.attr.status": {
				field: "status",
			},
			"request.resource.attr.amount": {
				field: "amount",
			},
		},
	});

	if (filters.kind === PlanKind.ALWAYS_ALLOWED) {
		const claims = await prisma.claim.findMany({
			where: {
				...(status ? { status } : {}),
			},
			include: {
				owner: true,
				approvedBy: true,
			},
			orderBy: {
				createdAt: "asc",
			},
		});

		return ClaimSchema.array().parse(claims.map(mapClaim));
	} else if (filters.kind === PlanKind.ALWAYS_DENIED) {
		return [];
	} else if (filters.kind === PlanKind.CONDITIONAL) {
		const claims = await prisma.claim.findMany({
			where: {
				...filters.filters,
				...(status ? { status } : {}),
			},
			include: {
				owner: true,
				approvedBy: true,
			},
			orderBy: {
				createdAt: "asc",
			},
		});
		return ClaimSchema.array().parse(claims.map(mapClaim));
	} else {
		return [];
	}
}
