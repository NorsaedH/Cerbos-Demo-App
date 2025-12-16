import type {
	IClaim,
	IExpense,
	ILoan,
	IPatient,
	ITransaction,
	IUser,
} from "@cerbos-hub-demo/shared";
import type {
	Claim,
	Expense,
	Loan,
	Patient,
	Transaction,
	User,
} from "./generated/prisma/client";

export function mapUser(u: User): IUser {
	return { id: u.id, name: u.name };
}

export function mapExpense(
	e: Expense & { owner: User; approvedBy: User | null },
): IExpense {
	return {
		id: e.id,
		ownerId: e.ownerId,
		owner: mapUser(e.owner),
		createdAt: e.createdAt.toISOString(),
		vendor: e.vendor,
		region: e.region,
		amount: e.amount,
		status: e.status as IExpense["status"],
		...(e.approvedById ? { approvedById: e.approvedById } : {}),
		...(e.approvedBy ? { approvedBy: mapUser(e.approvedBy) } : {}),
		scope: e.scope,
	};
}

export function mapLoan(
	l: Loan & { owner: User; approvedBy: User | null },
): ILoan {
	return {
		id: l.id,
		ownerId: l.ownerId,
		owner: mapUser(l.owner),
		createdAt: l.createdAt.toISOString(),
		loanType: l.loanType,
		amount: l.amount,
		interestRate: l.interestRate,
		term: l.term,
		status: l.status as ILoan["status"],
		...(l.approvedById ? { approvedById: l.approvedById } : {}),
		...(l.approvedBy ? { approvedBy: mapUser(l.approvedBy) } : {}),
		region: l.region,
		scope: l.scope,
	};
}

export function mapClaim(
	c: Claim & { owner: User; approvedBy: User | null },
): IClaim {
	return {
		id: c.id,
		ownerId: c.ownerId,
		owner: mapUser(c.owner),
		createdAt: c.createdAt.toISOString(),
		claimType: c.claimType,
		amount: c.amount,
		incidentDate: c.incidentDate.toISOString(),
		status: c.status as IClaim["status"],
		...(c.approvedById ? { approvedById: c.approvedById } : {}),
		...(c.approvedBy ? { approvedBy: mapUser(c.approvedBy) } : {}),
		region: c.region,
		scope: c.scope,
	};
}

export function mapPatient(
	p: Patient & { owner: User; approvedBy: User | null },
): IPatient {
	return {
		id: p.id,
		ownerId: p.ownerId,
		owner: mapUser(p.owner),
		createdAt: p.createdAt.toISOString(),
		patientName: p.patientName,
		patientId: p.patientId,
		dateOfBirth: p.dateOfBirth.toISOString(),
		gender: p.gender,
		phoneNumber: p.phoneNumber,
		email: p.email,
		address: p.address,
		status: p.status as IPatient["status"],
		assignedDoctor: p.assignedDoctor,
		hospital: p.hospital,
		medicalCondition: p.medicalCondition,
		...(p.admissionDate
			? { admissionDate: p.admissionDate.toISOString() }
			: {}),
		...(p.approvedById ? { approvedById: p.approvedById } : {}),
		...(p.approvedBy ? { approvedBy: mapUser(p.approvedBy) } : {}),
		region: p.region,
		scope: p.scope,
	};
}

export function mapTransaction(
	t: Transaction & { owner: User; approvedBy: User | null },
): ITransaction {
	return {
		id: t.id,
		ownerId: t.ownerId,
		owner: mapUser(t.owner),
		createdAt: t.createdAt.toISOString(),
		transactionType: t.transactionType,
		amount: t.amount,
		currency: t.currency,
		description: t.description,
		accountFrom: t.accountFrom,
		accountTo: t.accountTo,
		status: t.status as ITransaction["status"],
		reference: t.reference,
		...(t.approvedById ? { approvedById: t.approvedById } : {}),
		...(t.approvedBy ? { approvedBy: mapUser(t.approvedBy) } : {}),
		region: t.region,
		scope: t.scope,
	};
}
