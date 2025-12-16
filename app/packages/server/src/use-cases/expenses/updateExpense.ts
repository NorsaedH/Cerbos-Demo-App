import type { ExpenseUpdateRequest, IExpense } from "@cerbos-hub-demo/shared";
import { ExpenseSchema } from "@cerbos-hub-demo/shared";
import type { Request } from "express";
import { serverChecks } from "../../audit-log";
import { AuthorizationError, cerbos, RESOURCE_KINDS } from "../../cerbos";
import { prisma, resetVectorStore } from "../../db";
import type { Prisma } from "../../generated/prisma/client";
import { mapExpense } from "../../mappers";
import { tracer } from "../../tracing";

export async function updateExpense(
	id: string,
	data: ExpenseUpdateRequest,
	user: Request["user"],
	scope: string,
): Promise<IExpense> {
	const expense = await prisma.expense.findUnique({
		where: {
			id,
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
		actions: ["update"],
		scope,
	});

	const decision = await cerbos.checkResource({
		principal: user,
		resource: {
			kind: RESOURCE_KINDS.expense,
			id: expense.id,
			scope,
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
		actions: ["update"],
	});
	span.end();

	// METRICS FOR DEMO
	["update"].map((action) =>
		serverChecks.push({
			ts: new Date(),
			location: "server",
			principalId: user.id,
			resourceKind: RESOURCE_KINDS.expense,
			resourceId: expense.id,
			action,
			allowed: decision.isAllowed(action) || false,
			scope,
		}),
	);

	if (decision.isAllowed("update")) {
		const updateData: Prisma.ExpenseUpdateInput = {};
		if (data.vendor !== undefined) updateData.vendor = data.vendor;
		if (data.region !== undefined) updateData.region = data.region;
		if (data.amount !== undefined) updateData.amount = data.amount;

		const updatedExpense = await prisma.expense.update({
			where: {
				id,
			},
			data: updateData,
			include: {
				owner: true,
				approvedBy: true,
			},
		});
		await resetVectorStore();
		return ExpenseSchema.parse(mapExpense(updatedExpense));
	}

	throw new AuthorizationError("Permission denied");
}
