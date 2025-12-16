import { randomUUID } from "node:crypto";
import type {
	ITransaction,
	TransactionCreateRequest,
} from "@cerbos-hub-demo/shared";
import { TransactionSchema } from "@cerbos-hub-demo/shared";
import type { Request } from "express";
import { serverChecks } from "../../audit-log";
import { AuthorizationError, cerbos, RESOURCE_KINDS } from "../../cerbos";
import { prisma, resetVectorStore } from "../../db";
import type {
	Transaction as PrismaTransaction,
	User as PrismaUser,
} from "../../generated/prisma/client";
import { mapTransaction } from "../../mappers";
import { tracer } from "../../tracing";

export async function addTransaction(
	data: TransactionCreateRequest & { reference?: string },
	user: Request["user"],
	scope: string,
): Promise<ITransaction> {
	const span = tracer.startSpan("checkResource");
	span.setAttributes({
		principalId: user.id,
		principalRoles: user.roles,
		resourceKind: RESOURCE_KINDS.transaction,
		resourceId: "new",
		actions: ["create"],
		scope: scope,
	});

	const decision = await cerbos.checkResource({
		principal: user,
		resource: {
			kind: RESOURCE_KINDS.transaction,
			id: "new",
			scope: scope,
			attributes: {
				ownerId: user.id,
				transactionType: data.transactionType,
				amount: data.amount,
				currency: data.currency,
				accountFrom: data.accountFrom ?? "",
				accountTo: data.accountTo ?? "",
				status: "PENDING",
			},
		},
		actions: ["create"],
	});
	span.end();

	serverChecks.push({
		ts: new Date(),
		location: "server",
		principalId: user.id,
		resourceKind: RESOURCE_KINDS.transaction,
		scope: scope,
		resourceId: "new",
		action: "create",
		allowed: decision.isAllowed("create") || false,
	});

	if (!decision.isAllowed("create")) {
		throw new AuthorizationError("Permission denied");
	}

	const transaction = await prisma.transaction.create({
		data: {
			transactionType: data.transactionType,
			amount: data.amount,
			currency: data.currency,
			description: data.description,
			accountFrom: data.accountFrom ?? "",
			accountTo: data.accountTo ?? "",
			reference: data.reference ?? randomUUID(),
			status: "PENDING",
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

	const transactionWithRelations: PrismaTransaction & {
		owner: PrismaUser;
		approvedBy: PrismaUser | null;
	} = transaction;
	return TransactionSchema.parse(mapTransaction(transactionWithRelations));
}
