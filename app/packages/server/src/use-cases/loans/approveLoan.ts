import type { ILoan } from "@cerbos-hub-demo/shared";
import { LoanSchema } from "@cerbos-hub-demo/shared";
import type { Request } from "express";
import { serverChecks } from "../../audit-log";
import { AuthorizationError, cerbos, RESOURCE_KINDS } from "../../cerbos";
import { prisma, resetVectorStore } from "../../db";
import { mapLoan } from "../../mappers";
import { tracer } from "../../tracing";

export async function approveLoan(
	id: string,
	user: Request["user"],
	scope: string,
): Promise<ILoan> {
	const loan = await prisma.loan.findUnique({
		where: { id },
		include: {
			owner: true,
			approvedBy: true,
		},
	});

	if (!loan) {
		throw new Error("Loan not found");
	}

	const span = tracer.startSpan("checkResource");
	span.setAttributes({
		principalId: user.id,
		principalRoles: user.roles,
		resourceKind: RESOURCE_KINDS.loan,
		resourceId: loan.id,
		actions: ["approve"],
		scope: scope,
	});

	const decision = await cerbos.checkResource({
		principal: user,
		resource: {
			kind: RESOURCE_KINDS.loan,
			id: loan.id,
			scope: scope,
			attributes: {
				ownerId: loan.ownerId,
				loanType: loan.loanType,
				amount: loan.amount,
				interestRate: loan.interestRate,
				term: loan.term,
				status: loan.status,
				region: loan.region,
			},
		},
		actions: ["approve"],
	});
	span.end();

	serverChecks.push({
		ts: new Date(),
		location: "server",
		principalId: user.id,
		resourceKind: RESOURCE_KINDS.loan,
		scope: scope,
		resourceId: loan.id,
		action: "approve",
		allowed: decision.isAllowed("approve") || false,
	});

	if (!decision.isAllowed("approve")) {
		throw new AuthorizationError("Permission denied");
	}

	const approvedLoan = await prisma.loan.update({
		where: { id },
		data: {
			status: "APPROVED",
			approvedById: user.id,
		},
		include: {
			owner: true,
			approvedBy: true,
		},
	});

	await resetVectorStore();

	return LoanSchema.parse(mapLoan(approvedLoan));
}
