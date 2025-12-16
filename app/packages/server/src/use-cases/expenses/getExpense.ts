import type { IExpenseResponse } from "@cerbos-hub-demo/shared";
import { ExpenseResponseSchema } from "@cerbos-hub-demo/shared";
import type { Request } from "express";
import { serverChecks } from "../../audit-log";
import { AuthorizationError, cerbos, RESOURCE_KINDS } from "../../cerbos";
import { prisma } from "../../db";
import { mapExpense } from "../../mappers";
import { tracer } from "../../tracing";

export async function getExpense({
	id,
	user,
	scope,
}: {
	id: string;
	user: Request["user"];
	scope: string;
}): Promise<IExpenseResponse> {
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
		actions: ["view", "view:approver", "update", "delete", "approve"],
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
		actions: ["view", "view:approver", "update", "delete", "approve"],
	});
	span.end();

	// METRICS FOR DEMO
	["view", "view:approver", "update", "delete", "approve"].map((action) =>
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

	const permissions = {
		canViewApprover: !!decision.isAllowed("view:approver"),
		canView: !!decision.isAllowed("view"),
		canEdit: !!decision.isAllowed("update"),
		canDelete: !!decision.isAllowed("delete"),
		canApprove: !!decision.isAllowed("approve"),
	};

	if (decision.isAllowed("view")) {
		if (!decision.isAllowed("view:approver")) {
			return ExpenseResponseSchema.parse({
				expense: mapExpense({ ...expense, approvedBy: null }),
				permissions,
			});
		} else {
			return ExpenseResponseSchema.parse({
				expense: mapExpense(expense),
				permissions,
			});
		}
	}

	throw new AuthorizationError("Permission denied");
}
