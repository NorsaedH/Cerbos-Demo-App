import type { ITransactionResponse } from "@cerbos-hub-demo/shared";
import { TransactionResponseSchema } from "@cerbos-hub-demo/shared";
import type { Request } from "express";
import { serverChecks } from "../../audit-log";
import { AuthorizationError, cerbos, RESOURCE_KINDS } from "../../cerbos";
import { prisma } from "../../db";
import { mapTransaction } from "../../mappers";
import { tracer } from "../../tracing";

export async function getTransaction(
	id: string,
	user: Request["user"],
	scope: string,
): Promise<ITransactionResponse> {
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
		actions: ["view"],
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
		actions: ["view", "view:approver", "update", "delete", "approve"],
	});
	span.end();

	serverChecks.push({
		ts: new Date(),
		location: "server",
		principalId: user.id,
		resourceKind: RESOURCE_KINDS.transaction,
		scope: scope,
		resourceId: transaction.id,
		action: "view",
		allowed: decision.isAllowed("view") || false,
	});

	if (decision.isAllowed("view")) {
		const permissions = {
			canViewApprover: !!decision.isAllowed("view:approver"),
			canView: !!decision.isAllowed("view"),
			canEdit: !!decision.isAllowed("update"),
			canDelete: !!decision.isAllowed("delete"),
			canApprove: !!decision.isAllowed("approve"),
		};

		if (!decision.isAllowed("view:approver")) {
			return TransactionResponseSchema.parse({
				transaction: mapTransaction({ ...transaction, approvedBy: null }),
				permissions,
			});
		}

		return TransactionResponseSchema.parse({
			transaction: mapTransaction(transaction),
			permissions,
		});
	}

	throw new AuthorizationError("Permission denied");
}
