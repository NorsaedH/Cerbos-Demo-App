import {
	index,
	layout,
	type RouteConfig,
	route,
} from "@react-router/dev/routes";

export default [
	index("routes/index.tsx"),
	route("select-use-case", "routes/use-case-picker.tsx"),
	layout("./layout-authenticated.tsx", [
		route("select-organization", "routes/organization-picker.tsx"),
		layout("./layout-organization.tsx", [
			route("home", "routes/home.tsx"),
			route("profile", "routes/profile.tsx"),
			route("expenses", "use-cases/expenses/routes/list-expenses.tsx"),
			route("expenses/create", "use-cases/expenses/routes/create-expense.tsx"),
			route("expenses/:id", "use-cases/expenses/routes/view-expense.tsx"),
			route("expenses/:id/edit", "use-cases/expenses/routes/edit-expense.tsx"),
			route("loans", "use-cases/loans/routes/list-loans.tsx"),
			route("loans/create", "use-cases/loans/routes/create-loan.tsx"),
			route("loans/:id", "use-cases/loans/routes/view-loan.tsx"),
			route("loans/:id/edit", "use-cases/loans/routes/edit-loan.tsx"),
			route("claims", "use-cases/claims/routes/list-claims.tsx"),
			route("claims/create", "use-cases/claims/routes/create-claim.tsx"),
			route("claims/:id", "use-cases/claims/routes/view-claim.tsx"),
			route("claims/:id/edit", "use-cases/claims/routes/edit-claim.tsx"),
			route("patients", "use-cases/patients/routes/list-patients.tsx"),
			route("patients/create", "use-cases/patients/routes/create-patient.tsx"),
			route("patients/:id", "use-cases/patients/routes/view-patient.tsx"),
			route("patients/:id/edit", "use-cases/patients/routes/edit-patient.tsx"),
			route(
				"transactions",
				"use-cases/transactions/routes/list-transactions.tsx",
			),
			route(
				"transactions/create",
				"use-cases/transactions/routes/create-transaction.tsx",
			),
			route(
				"transactions/:id",
				"use-cases/transactions/routes/view-transaction.tsx",
			),
			route(
				"transactions/:id/edit",
				"use-cases/transactions/routes/edit-transaction.tsx",
			),
			route("reports", "routes/reports.tsx"),
			route("tax", "routes/tax.tsx"),
			route("admin", "routes/admin.tsx"),
		]),
	]),
] satisfies RouteConfig;
