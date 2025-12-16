import { GRPC as Cerbos } from "@cerbos/grpc";
// Local PDP
export const cerbos = new Cerbos(process.env.CERBOS_HOST || "localhost:3593", {
	tls: false,
	adminCredentials: {
		username: process.env.CERBOS_ADMIN_USERNAME || "cerbos",
		password: process.env.CERBOS_ADMIN_PASSWORD || "cerbosAdmin",
	},
});

export const RESOURCE_KINDS = {
	expense: "app::expense",
	loan: "app::loan",
	claim: "app::claim",
	patient: "app::patient",
	transaction: "app::transaction",
	entitlements: "app::entitlements",
	users: "app::users",
	expenses_service: "svc::expenses",
	transactions_service: "svc::transactions",
	claims_service: "svc::claims",
	loans_service: "svc::loans",
	patients_service: "svc::patients",
	account_service: "svc::account",
	mcp_expenses: "mcp::expenses",
	mcp_loans: "mcp::loans",
	mcp_claims: "mcp::claims",
	mcp_patients: "mcp::patients",
	mcp_transactions: "mcp::transactions",
} as const;

export class AuthorizationError extends Error {
	constructor(message: string) {
		super(message);
		this.name = "AuthorizationError";
	}
}
