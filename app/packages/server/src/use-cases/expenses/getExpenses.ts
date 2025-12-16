import { PlanKind, queryPlanToPrisma } from "@cerbos/orm-prisma";
import type { IExpense } from "@cerbos-hub-demo/shared";
import { ExpenseSchema } from "@cerbos-hub-demo/shared";
import type { Request } from "express";
import { AuthorizationError, cerbos, RESOURCE_KINDS } from "../../cerbos";
import { prisma } from "../../db";
import { mapExpense } from "../../mappers";

export async function getExpenses({
	user,
	scope,
	status,
}: {
	scope: string;
	user: Request["user"];
	status?: "OPEN" | "APPROVED" | "REJECTED";
}): Promise<IExpense[]> {
	const queryPlan = await cerbos.planResources({
		principal: user,
		resource: { kind: RESOURCE_KINDS.expense, scope: scope },
		action: "view",
	});

	const filters = queryPlanToPrisma({
		queryPlan: queryPlan,
		mapper: {
			"request.resource.attr.ownerId": {
				field: "ownerId",
			},
			"request.resource.attr.department": {
				field: "department",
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
		const expenses = await prisma.expense.findMany({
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

		return ExpenseSchema.array().parse(expenses.map(mapExpense));
	} else if (filters.kind === PlanKind.ALWAYS_DENIED) {
		throw new AuthorizationError("Permission denied");
	} else if (filters.kind === PlanKind.CONDITIONAL) {
		const expenses = await prisma.expense.findMany({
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
		return ExpenseSchema.array().parse(expenses.map(mapExpense));
	} else {
		return [];
	}
}
