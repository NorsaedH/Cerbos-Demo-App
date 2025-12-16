import type { ExpenseCreateRequest, IExpense } from "@cerbos-hub-demo/shared";
import { ExpenseSchema } from "@cerbos-hub-demo/shared";
import type { Request } from "express";
import { serverChecks } from "../../audit-log";
import { AuthorizationError, cerbos, RESOURCE_KINDS } from "../../cerbos";
import { prisma, resetVectorStore } from "../../db";
import { mapExpense } from "../../mappers";
import { tracer } from "../../tracing";

export async function addExpense(
	data: ExpenseCreateRequest,
	user: Request["user"],
	scope: string,
): Promise<IExpense> {
	const span = tracer.startSpan("checkResource");
	span.setAttributes({
		principalId: user.id,
		principalRoles: user.roles,
		resourceKind: RESOURCE_KINDS.expense,
		resourceId: "new",
		actions: ["create"],
		scope: scope,
	});

	const decision = await cerbos.checkResource({
		principal: user,
		resource: {
			kind: RESOURCE_KINDS.expense,
			id: "new",
			scope: scope,
			attributes: {
				ownerId: user.id,
				amount: data.amount,
				status: "OPEN",
			},
		},
		actions: ["create"],
	});
	span.end();

	// METRICS FOR DEMO
	serverChecks.push({
		ts: new Date(),
		location: "server",
		principalId: user.id,
		resourceKind: RESOURCE_KINDS.expense,
		scope: scope,
		resourceId: "new",
		action: "create",
		allowed: decision.isAllowed("create") || false,
	});

	if (!decision.isAllowed("create")) {
		throw new AuthorizationError("Permission denied");
	}

	const expense = await prisma.expense.create({
		data: {
			vendor: data.vendor,
			amount: data.amount,
			status: "OPEN",
			region: user.attributes.region || "unknown",
			ownerId: user.id,
			scope: scope,
		},
		include: {
			owner: true,
			approvedBy: true,
		},
	});

	await resetVectorStore();

	return ExpenseSchema.parse(mapExpense(expense));
}
