import { PlanKind, queryPlanToPrisma } from "@cerbos/orm-prisma";
import type { ILoan } from "@cerbos-hub-demo/shared";
import { LoanSchema } from "@cerbos-hub-demo/shared";
import type { Request } from "express";
import { serverChecks } from "../../audit-log";
import { cerbos, RESOURCE_KINDS } from "../../cerbos";
import { prisma } from "../../db";
import { mapLoan } from "../../mappers";
import { tracer } from "../../tracing";

export async function getLoans({
	user,
	scope,
	status,
}: {
	scope: string;
	user: Request["user"];
	status?: "PENDING" | "APPROVED" | "REJECTED";
}): Promise<ILoan[]> {
	const span = tracer.startSpan("planResources");
	span.setAttributes({
		principalId: user.id,
		principalRoles: user.roles,
		resourceKind: RESOURCE_KINDS.loan,
		action: "view",
		scope: scope,
	});

	const queryPlan = await cerbos.planResources({
		principal: user,
		resource: { kind: RESOURCE_KINDS.loan, scope: scope },
		action: "view",
	});
	span.end();

	serverChecks.push({
		ts: new Date(),
		location: "server",
		principalId: user.id,
		resourceKind: RESOURCE_KINDS.loan,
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
			"request.resource.attr.loanType": {
				field: "loanType",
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
		const loans = await prisma.loan.findMany({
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

		return LoanSchema.array().parse(loans.map(mapLoan));
	} else if (filters.kind === PlanKind.ALWAYS_DENIED) {
		return [];
	} else if (filters.kind === PlanKind.CONDITIONAL) {
		const loans = await prisma.loan.findMany({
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
		return LoanSchema.array().parse(loans.map(mapLoan));
	} else {
		return [];
	}
}
