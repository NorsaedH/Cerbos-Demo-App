import { UIPermissionsSchema } from "@cerbos-hub-demo/shared";
import { Router } from "express";
import { resetServerChecks, serverChecks } from "./audit-log";
import { cerbos, RESOURCE_KINDS } from "./cerbos";

import cerbosRouter from "./cerbos-routes";
import { restoreInitialData } from "./db";
import { spiffeMiddleware } from "./spiffe";
import claimsRouter from "./use-cases/claims/routes";
import expensesRouter from "./use-cases/expenses/routes";
import loansRouter from "./use-cases/loans/routes";
import patientsRouter from "./use-cases/patients/routes";
import transactionsRouter from "./use-cases/transactions/routes";

const router = Router();

router.use(
	"/expenses",
	spiffeMiddleware("expenses", RESOURCE_KINDS.expenses_service),
	expensesRouter,
);
router.use(
	"/transactions",
	spiffeMiddleware("transactions", RESOURCE_KINDS.transactions_service),
	transactionsRouter,
);
router.use(
	"/claims",
	spiffeMiddleware("claims", RESOURCE_KINDS.claims_service),
	claimsRouter,
);
router.use(
	"/loans",
	spiffeMiddleware("loans", RESOURCE_KINDS.loans_service),
	loansRouter,
);
router.use(
	"/patients",
	spiffeMiddleware("patients", RESOURCE_KINDS.patients_service),
	patientsRouter,
);

router.get("/me", async (req, res) => {
	const permissions = await cerbos.checkResource({
		principal: req.user,
		resource: {
			kind: RESOURCE_KINDS.entitlements,
			id: "check",
			scope: req.scope,
			attributes: {},
		},
		actions: [
			"admin",
			"expenses",
			"reports",
			"tax",
			"transactions",
			"claims",
			"patients",
			"loans",
		],
	});

	const entitlements = UIPermissionsSchema.parse({
		admin: !!permissions.isAllowed("admin"),
		expenses: !!permissions.isAllowed("expenses"),
		reports: !!permissions.isAllowed("reports"),
		tax: !!permissions.isAllowed("tax"),
		transactions: !!permissions.isAllowed("transactions"),
		claims: !!permissions.isAllowed("claims"),
		patients: !!permissions.isAllowed("patients"),
		loans: !!permissions.isAllowed("loans"),
	});

	res.json({
		user: req.user,
		entitlements,
	});
	return;
});

router.use("/cerbos", cerbosRouter);

router.get("/_/usage", (_req, res) => {
	res.json({ server: serverChecks });
});

router.post("/_/usage", (req, res) => {
	if (req.body) {
		serverChecks.push(req.body);
	}
	res.json({ saved: true });
});

router.post("/_/usage/reset", async (_req, res) => {
	resetServerChecks();
	res.json();
});

router.post("/_/usage/resetDatabase", async (_req, res) => {
	resetServerChecks();
	try {
		await restoreInitialData();
	} catch (e) {
		console.error(e);
	}
	res.json();
});

export default router;
