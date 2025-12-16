import { z } from "zod";

// Domain model schemas
export const UserSchema = z.object({
	id: z.string(),
	name: z.string(),
});
export type IUser = z.infer<typeof UserSchema>;

export const ExpenseSchema = z.object({
	id: z.string(),
	ownerId: z.string(),
	owner: UserSchema,
	createdAt: z.string(),
	vendor: z.string(),
	region: z.string(),
	amount: z.number(),
	status: z.enum(["OPEN", "APPROVED", "REJECTED"]),
	approvedById: z.string().optional(),
	approvedBy: UserSchema.optional(),
	scope: z.string(),
});
export type IExpense = z.infer<typeof ExpenseSchema>;

export const ClaimSchema = z.object({
	id: z.string(),
	ownerId: z.string(),
	owner: UserSchema,
	createdAt: z.string(),
	claimType: z.string(),
	amount: z.number(),
	incidentDate: z.string(),
	status: z.enum(["SUBMITTED", "UNDER_REVIEW", "APPROVED", "REJECTED", "PAID"]),
	approvedById: z.string().optional(),
	approvedBy: UserSchema.optional(),
	region: z.string(),
	scope: z.string(),
});
export type IClaim = z.infer<typeof ClaimSchema>;

export const LoanSchema = z.object({
	id: z.string(),
	ownerId: z.string(),
	owner: UserSchema,
	createdAt: z.string(),
	loanType: z.string(),
	amount: z.number(),
	interestRate: z.number(),
	term: z.number(),
	status: z.enum(["PENDING", "APPROVED", "REJECTED", "DISBURSED"]),
	approvedById: z.string().optional(),
	approvedBy: UserSchema.optional(),
	region: z.string(),
	scope: z.string(),
});
export type ILoan = z.infer<typeof LoanSchema>;

export const PatientSchema = z.object({
	id: z.string(),
	ownerId: z.string(),
	owner: UserSchema,
	createdAt: z.string(),
	patientName: z.string(),
	patientId: z.string(),
	dateOfBirth: z.string(),
	gender: z.string(),
	phoneNumber: z.string(),
	email: z.string(),
	address: z.string(),
	status: z.enum(["REGISTERED", "ACTIVE", "INACTIVE", "DISCHARGED"]),
	assignedDoctor: z.string(),
	hospital: z.string(),
	medicalCondition: z.string(),
	admissionDate: z.string().optional(),
	approvedById: z.string().optional(),
	approvedBy: UserSchema.optional(),
	region: z.string(),
	scope: z.string(),
});
export type IPatient = z.infer<typeof PatientSchema>;

export const TransactionSchema = z.object({
	id: z.string(),
	ownerId: z.string(),
	owner: UserSchema,
	createdAt: z.string(),
	transactionType: z.string(),
	amount: z.number(),
	currency: z.string(),
	description: z.string(),
	accountFrom: z.string(),
	accountTo: z.string(),
	status: z.enum(["PENDING", "COMPLETED", "FAILED", "CANCELLED"]),
	reference: z.string(),
	approvedById: z.string().optional(),
	approvedBy: UserSchema.optional(),
	region: z.string(),
	scope: z.string(),
});
export type ITransaction = z.infer<typeof TransactionSchema>;

// Permission schemas
export const ResourcePermissionsSchema = z.object({
	canApprove: z.boolean(),
	canDelete: z.boolean(),
	canView: z.boolean(),
	canViewApprover: z.boolean(),
	canEdit: z.boolean(),
});
export type IExpensePermissions = z.infer<typeof ResourcePermissionsSchema>;
export type IClaimPermissions = z.infer<typeof ResourcePermissionsSchema>;
export type ILoanPermissions = z.infer<typeof ResourcePermissionsSchema>;
export type IPatientPermissions = z.infer<typeof ResourcePermissionsSchema>;
export type ITransactionPermissions = z.infer<typeof ResourcePermissionsSchema>;

// UI entitlements schema
export const UIPermissionsSchema = z.object({
	expenses: z.boolean(),
	reports: z.boolean(),
	admin: z.boolean(),
	tax: z.boolean(),
	loans: z.boolean(),
	patients: z.boolean(),
	transactions: z.boolean(),
	claims: z.boolean(),
});
export type UIPermissions = z.infer<typeof UIPermissionsSchema>;

// API response schemas
export const ExpenseResponseSchema = z.object({
	expense: ExpenseSchema,
	permissions: ResourcePermissionsSchema,
});
export type IExpenseResponse = z.infer<typeof ExpenseResponseSchema>;

export const ClaimResponseSchema = z.object({
	claim: ClaimSchema,
	permissions: ResourcePermissionsSchema,
});
export type IClaimResponse = z.infer<typeof ClaimResponseSchema>;

export const LoanResponseSchema = z.object({
	loan: LoanSchema,
	permissions: ResourcePermissionsSchema,
});
export type ILoanResponse = z.infer<typeof LoanResponseSchema>;

export const PatientResponseSchema = z.object({
	patient: PatientSchema,
	permissions: ResourcePermissionsSchema,
});
export type IPatientResponse = z.infer<typeof PatientResponseSchema>;

export const TransactionResponseSchema = z.object({
	transaction: TransactionSchema,
	permissions: ResourcePermissionsSchema,
});
export type ITransactionResponse = z.infer<typeof TransactionResponseSchema>;
