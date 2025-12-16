import type {
	ITransaction,
	TransactionUpdateRequest,
} from "@cerbos-hub-demo/shared";
import { TransactionSchema } from "@cerbos-hub-demo/shared";
import type { Request } from "express";
import { serverChecks } from "../../audit-log";
import { AuthorizationError, cerbos, RESOURCE_KINDS } from "../../cerbos";
import { prisma, resetVectorStore } from "../../db";
import { mapTransaction } from "../../mappers";
import { tracer } from "../../tracing";

export async function updateTransaction(
	id: string,
	data: TransactionUpdateRequest & { reference?: string },
	user: Request["user"],
	scope: string,
): Promise<ITransaction> {
	const transaction = await prisma.transaction.findUnique({
		where: { id },
		include: {
			owner: true,
			approvedBy: true,
		},
	});

	if (!transaction) {
		throw new Error("Transaction not found");
	}

	const span = tracer.startSpan("checkResource");
	span.setAttributes({
		principalId: user.id,
		principalRoles: user.roles,
		resourceKind: RESOURCE_KINDS.transaction,
		resourceId: transaction.id,
		actions: ["update"],
		scope: scope,
	});

	const decision = await cerbos.checkResource({
		principal: user,
		resource: {
			kind: RESOURCE_KINDS.transaction,
			id: transaction.id,
			scope: scope,
			attributes: {
				ownerId: transaction.ownerId,
				transactionType: transaction.transactionType,
				amount: transaction.amount,
				currency: transaction.currency,
				accountFrom: transaction.accountFrom,
				accountTo: transaction.accountTo,
				status: transaction.status,
				region: transaction.region,
			},
		},
		actions: ["update"],
	});
	span.end();

	serverChecks.push({
		ts: new Date(),
		location: "server",
		principalId: user.id,
		resourceKind: RESOURCE_KINDS.transaction,
		scope: scope,
		resourceId: transaction.id,
		action: "update",
		allowed: decision.isAllowed("update") || false,
	});

	if (!decision.isAllowed("update")) {
		throw new AuthorizationError("Permission denied");
	}

	const updateData: Record<string, unknown> = {};
	if (data.transactionType !== undefined)
		updateData.transactionType = data.transactionType;
	if (data.amount !== undefined) updateData.amount = data.amount;
	if (data.currency !== undefined) updateData.currency = data.currency;
	if (data.description !== undefined) updateData.description = data.description;
	if (data.accountFrom !== undefined) updateData.accountFrom = data.accountFrom;
	if (data.accountTo !== undefined) updateData.accountTo = data.accountTo;
	if (data.region !== undefined) updateData.region = data.region;
	if (data.reference !== undefined) updateData.reference = data.reference;

	const updatedTransaction = await prisma.transaction.update({
		where: { id },
		data: updateData,
		include: {
			owner: true,
			approvedBy: true,
		},
	});

	await resetVectorStore();

	return TransactionSchema.parse(mapTransaction(updatedTransaction));
}
