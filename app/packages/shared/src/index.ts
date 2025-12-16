// Models

export type {
	ClaimCreateRequest,
	ClaimUpdateRequest,
	ExpenseCreateRequest,
	ExpenseUpdateRequest,
	LoanCreateRequest,
	LoanUpdateRequest,
	PatientCreateRequest,
	PatientUpdateRequest,
	TransactionCreateRequest,
	TransactionUpdateRequest,
} from "./types/dto.js";
// Request DTOs (Zod schemas + inferred types)
export {
	ClaimCreateSchema,
	ClaimUpdateSchema,
	ExpenseCreateSchema,
	ExpenseUpdateSchema,
	LoanCreateSchema,
	LoanUpdateSchema,
	PatientCreateSchema,
	PatientUpdateSchema,
	TransactionCreateSchema,
	TransactionUpdateSchema,
} from "./types/dto.js";
// API Response types (Zod-inferred)
// Permissions (Zod-inferred)
export type {
	IClaim,
	IClaimPermissions,
	IClaimResponse,
	IExpense,
	IExpensePermissions,
	IExpenseResponse,
	ILoan,
	ILoanPermissions,
	ILoanResponse,
	IPatient,
	IPatientPermissions,
	IPatientResponse,
	ITransaction,
	ITransactionPermissions,
	ITransactionResponse,
	IUser,
	UIPermissions,
} from "./types/schemas.js";
// Also export the runtime Zod schemas if consumers need validation
export {
	ClaimResponseSchema,
	ClaimSchema,
	ExpenseResponseSchema,
	ExpenseSchema,
	LoanResponseSchema,
	LoanSchema,
	PatientResponseSchema,
	PatientSchema,
	ResourcePermissionsSchema,
	TransactionResponseSchema,
	TransactionSchema,
	UIPermissionsSchema,
	UserSchema,
} from "./types/schemas.js";
