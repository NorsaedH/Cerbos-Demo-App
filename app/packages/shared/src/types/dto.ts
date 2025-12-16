import { z } from "zod";

// Zod is the source of truth for DTO shapes

// Expenses
export const ExpenseCreateSchema = z.object({
	vendor: z.string().min(1),
	amount: z.number().positive(),
	region: z.string().min(1),
});
export type ExpenseCreateRequest = z.infer<typeof ExpenseCreateSchema>;

export const ExpenseUpdateSchema = z.object({
	vendor: z.string().min(1).optional(),
	amount: z.number().positive().optional(),
	region: z.string().min(1).optional(),
});
export type ExpenseUpdateRequest = z.infer<typeof ExpenseUpdateSchema>;

// Loans
export const LoanCreateSchema = z.object({
	loanType: z.string().min(1),
	amount: z.number().positive(),
	interestRate: z.number(),
	term: z.number().int().positive(),
	region: z.string().min(1),
});
export type LoanCreateRequest = z.infer<typeof LoanCreateSchema>;

export const LoanUpdateSchema = z.object({
	loanType: z.string().min(1).optional(),
	amount: z.number().positive().optional(),
	interestRate: z.number().optional(),
	term: z.number().int().positive().optional(),
	region: z.string().min(1).optional(),
});
export type LoanUpdateRequest = z.infer<typeof LoanUpdateSchema>;

// Claims
export const ClaimCreateSchema = z.object({
	claimType: z.string().min(1),
	amount: z.number().positive(),
	incidentDate: z.string().min(1), // ISO or yyyy-mm-dd
	region: z.string().min(1),
});
export type ClaimCreateRequest = z.infer<typeof ClaimCreateSchema>;

export const ClaimUpdateSchema = z.object({
	claimType: z.string().min(1).optional(),
	amount: z.number().positive().optional(),
	incidentDate: z.string().min(1).optional(),
	region: z.string().min(1).optional(),
});
export type ClaimUpdateRequest = z.infer<typeof ClaimUpdateSchema>;

// Patients
export const PatientCreateSchema = z.object({
	patientName: z.string().min(1),
	patientId: z.string().min(1),
	dateOfBirth: z.string().min(1),
	gender: z.string().min(1),
	phoneNumber: z.string().min(1),
	email: z.string().email(),
	address: z.string().min(1),
	assignedDoctor: z.string().min(1),
	hospital: z.string().min(1),
	medicalCondition: z.string().min(1),
	admissionDate: z.string().min(1),
	region: z.string().min(1),
});
export type PatientCreateRequest = z.infer<typeof PatientCreateSchema>;

export const PatientUpdateSchema = z.object({
	patientName: z.string().min(1).optional(),
	patientId: z.string().min(1).optional(),
	dateOfBirth: z.string().min(1).optional(),
	gender: z.string().min(1).optional(),
	phoneNumber: z.string().min(1).optional(),
	email: z.string().email().optional(),
	address: z.string().min(1).optional(),
	assignedDoctor: z.string().min(1).optional(),
	hospital: z.string().min(1).optional(),
	medicalCondition: z.string().min(1).optional(),
	admissionDate: z.string().min(1).optional(),
	region: z.string().min(1).optional(),
	status: z.enum(["ACTIVE", "DISCHARGED"]).optional(),
});
export type PatientUpdateRequest = z.infer<typeof PatientUpdateSchema>;

// Transactions
export const TransactionCreateSchema = z.object({
	transactionType: z.string().min(1),
	amount: z.number().positive(),
	currency: z.string().min(1),
	description: z.string().min(1),
	accountFrom: z.string().optional(),
	accountTo: z.string().optional(),
	region: z.string().min(1),
});
export type TransactionCreateRequest = z.infer<typeof TransactionCreateSchema>;

export const TransactionUpdateSchema = z.object({
	transactionType: z.string().min(1).optional(),
	amount: z.number().positive().optional(),
	currency: z.string().min(1).optional(),
	description: z.string().min(1).optional(),
	accountFrom: z.string().optional(),
	accountTo: z.string().optional(),
	region: z.string().min(1).optional(),
});
export type TransactionUpdateRequest = z.infer<typeof TransactionUpdateSchema>;
