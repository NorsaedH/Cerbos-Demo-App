import type { ITransaction } from "@cerbos-hub-demo/shared";
import { TransactionSchema } from "@cerbos-hub-demo/shared";
import type { Request } from "express";
import { serverChecks } from "../../audit-log";
import { AuthorizationError, cerbos, RESOURCE_KINDS } from "../../cerbos";
import { prisma, resetVectorStore } from "../../db";
import { mapTransaction } from "../../mappers";
import { tracer } from "../../tracing";

export async function deleteTransaction(
	id: string,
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
		actions: ["delete"],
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
		actions: ["delete"],
	});
	span.end();

	serverChecks.push({
		ts: new Date(),
		location: "server",
		principalId: user.id,
		resourceKind: RESOURCE_KINDS.transaction,
		scope: scope,
		resourceId: transaction.id,
		action: "delete",
		allowed: decision.isAllowed("delete") || false,
	});

	if (!decision.isAllowed("delete")) {
		throw new AuthorizationError("Permission denied");
	}

	const deletedTransaction = await prisma.transaction.delete({
		where: { id },
		include: {
			owner: true,
			approvedBy: true,
		},
	});

	await resetVectorStore();

	return TransactionSchema.parse(mapTransaction(deletedTransaction));
}
