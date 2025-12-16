import { PlanKind, queryPlanToPrisma } from "@cerbos/orm-prisma";
import type { ITransaction } from "@cerbos-hub-demo/shared";
import { TransactionSchema } from "@cerbos-hub-demo/shared";
import type { Request } from "express";
import { serverChecks } from "../../audit-log";
import { cerbos, RESOURCE_KINDS } from "../../cerbos";
import { prisma } from "../../db";
import { mapTransaction } from "../../mappers";
import { tracer } from "../../tracing";

export async function getTransactions({
	user,
	scope,
	status,
}: {
	scope: string;
	user: Request["user"];
	status?: "PENDING" | "COMPLETED" | "FAILED";
}): Promise<ITransaction[]> {
	const span = tracer.startSpan("planResources");
	span.setAttributes({
		principalId: user.id,
		principalRoles: user.roles,
		resourceKind: RESOURCE_KINDS.transaction,
		action: "view",
		scope: scope,
	});

	const queryPlan = await cerbos.planResources({
		principal: user,
		resource: { kind: RESOURCE_KINDS.transaction, scope: scope },
		action: "view",
	});
	span.end();

	serverChecks.push({
		ts: new Date(),
		location: "server",
		principalId: user.id,
		resourceKind: RESOURCE_KINDS.transaction,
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
			"request.resource.attr.transactionType": {
				field: "transactionType",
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
			"request.resource.attr.currency": {
				field: "currency",
			},
		},
	});

	if (filters.kind === PlanKind.ALWAYS_ALLOWED) {
		const transactions = await prisma.transaction.findMany({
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

		return TransactionSchema.array().parse(transactions.map(mapTransaction));
	} else if (filters.kind === PlanKind.ALWAYS_DENIED) {
		return [];
	} else if (filters.kind === PlanKind.CONDITIONAL) {
		const transactions = await prisma.transaction.findMany({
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
		return TransactionSchema.array().parse(transactions.map(mapTransaction));
	} else {
		return [];
	}
}
