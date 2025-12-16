import type { ILoan, LoanUpdateRequest } from "@cerbos-hub-demo/shared";
import { LoanSchema } from "@cerbos-hub-demo/shared";
import type { Request } from "express";
import { serverChecks } from "../../audit-log";
import { AuthorizationError, cerbos, RESOURCE_KINDS } from "../../cerbos";
import { prisma, resetVectorStore } from "../../db";
import type { Prisma } from "../../generated/prisma/client";
import { mapLoan } from "../../mappers";
import { tracer } from "../../tracing";

export async function updateLoan(
	id: string,
	data: LoanUpdateRequest,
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
		actions: ["update"],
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
		actions: ["update"],
	});
	span.end();

	serverChecks.push({
		ts: new Date(),
		location: "server",
		principalId: user.id,
		resourceKind: RESOURCE_KINDS.loan,
		scope: scope,
		resourceId: loan.id,
		action: "update",
		allowed: decision.isAllowed("update") || false,
	});

	if (!decision.isAllowed("update")) {
		throw new AuthorizationError("Permission denied");
	}

	const updateData: Prisma.LoanUpdateInput = {};
	if (data.loanType !== undefined) updateData.loanType = data.loanType;
	if (data.amount !== undefined) updateData.amount = data.amount;
	if (data.interestRate !== undefined)
		updateData.interestRate = data.interestRate;
	if (data.term !== undefined) updateData.term = data.term;
	if (data.region !== undefined) updateData.region = data.region;

	const updatedLoan = await prisma.loan.update({
		where: { id },
		data: updateData,
		include: {
			owner: true,
			approvedBy: true,
		},
	});

	await resetVectorStore();

	return LoanSchema.parse(mapLoan(updatedLoan));
}
