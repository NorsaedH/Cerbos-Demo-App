import type { ILoan, LoanCreateRequest } from "@cerbos-hub-demo/shared";
import { LoanSchema } from "@cerbos-hub-demo/shared";
import type { Request } from "express";
import { serverChecks } from "../../audit-log";
import { AuthorizationError, cerbos, RESOURCE_KINDS } from "../../cerbos";
import { prisma, resetVectorStore } from "../../db";
import { mapLoan } from "../../mappers";
import { tracer } from "../../tracing";

export async function addLoan(
	data: LoanCreateRequest,
	user: Request["user"],
	scope: string,
): Promise<ILoan> {
	const span = tracer.startSpan("checkResource");
	span.setAttributes({
		principalId: user.id,
		principalRoles: user.roles,
		resourceKind: RESOURCE_KINDS.loan,
		resourceId: "new",
		actions: ["create"],
		scope: scope,
	});

	const decision = await cerbos.checkResource({
		principal: user,
		resource: {
			kind: RESOURCE_KINDS.loan,
			id: "new",
			scope: scope,
			attributes: {
				ownerId: user.id,
				loanType: data.loanType,
				amount: data.amount,
				interestRate: data.interestRate,
				term: data.term,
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
		resourceKind: RESOURCE_KINDS.loan,
		scope: scope,
		resourceId: "new",
		action: "create",
		allowed: decision.isAllowed("create") || false,
	});

	if (!decision.isAllowed("create")) {
		throw new AuthorizationError("Permission denied");
	}

	const loan = await prisma.loan.create({
		data: {
			loanType: data.loanType,
			amount: data.amount,
			interestRate: data.interestRate,
			term: data.term,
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

	return LoanSchema.parse(mapLoan(loan));
}
