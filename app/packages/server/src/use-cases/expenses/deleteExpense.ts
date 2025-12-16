import type { IExpense } from "@cerbos-hub-demo/shared";
import { ExpenseSchema } from "@cerbos-hub-demo/shared";
import type { Request } from "express";
import { serverChecks } from "../../audit-log";
import { AuthorizationError, cerbos, RESOURCE_KINDS } from "../../cerbos";
import { prisma, resetVectorStore } from "../../db";
import { mapExpense } from "../../mappers";
import { tracer } from "../../tracing";

export async function deleteExpense(
	id: string,
	user: Request["user"],
	scope: string,
): Promise<IExpense> {
	const expense = await prisma.expense.findUnique({
		where: {
			id: id,
		},
		include: {
			owner: true,
			approvedBy: true,
		},
	});
	if (!expense) {
		throw new Error("Expense not found");
	}

	const span = tracer.startSpan("checkResource");
	span.setAttributes({
		principalId: user.id,
		principalRoles: user.roles,
		resourceKind: RESOURCE_KINDS.expense,
		resourceId: expense.id,
		actions: ["delete"],
		scope: scope,
	});
	const decision = await cerbos.checkResource({
		principal: user,
		resource: {
			kind: RESOURCE_KINDS.expense,
			id: expense.id,
			scope: scope,
			attributes: {
				vendor: expense.vendor,
				region: expense.region,
				amount: expense.amount,
				status: expense.status,
				ownerId: expense.owner.id,
				createdAt: expense.createdAt.toISOString(),
				approvedBy: expense.approvedBy?.id ?? null,
			},
		},
		actions: ["delete"],
	});
	span.end();
	// METRICS FOR DEMO
	["delete"].map((action) =>
		serverChecks.push({
			ts: new Date(),
			location: "server",
			principalId: user.id,
			resourceKind: RESOURCE_KINDS.expense,
			scope: scope,
			resourceId: expense.id,
			action,
			allowed: decision.isAllowed(action) || false,
		}),
	);

	if (decision.isAllowed("delete")) {
		await prisma.expense.delete({
			where: {
				id: expense.id,
			},
		});
		await resetVectorStore();
		return ExpenseSchema.parse(mapExpense(expense));
	} else {
		throw new AuthorizationError("Permission denied");
	}
}
