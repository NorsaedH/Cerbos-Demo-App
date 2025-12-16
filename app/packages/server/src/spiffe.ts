import type { NextFunction, Request, Response } from "express";
import { serverChecks } from "./audit-log";
import { cerbos, RESOURCE_KINDS } from "./cerbos";

export const spiffeMiddleware = (name: string, kind: string) => {
	return async (req: Request, _res: Response, next: NextFunction) => {
		if (req.path.startsWith("/_/")) {
			next();
			return;
		}

		//dummy check
		await cerbos.checkResource({
			principal: {
				id: `spiffe://cerbfinance.dev/svc/${name}`,
				roles: ["SERVICE"],
			},
			resource: {
				kind: RESOURCE_KINDS.account_service,
				id: "spiffe://cerbfinance.dev/svc/account",
			},
			actions: ["CALL"],
		});

		serverChecks.push({
			ts: new Date(),
			location: "server",
			principalId: `spiffe://cerbfinance.dev/svc/${name}`,
			resourceKind: kind,
			resourceId: "spiffe://cerbfinance.dev/svc/account",
			action: "CALL",
			allowed: true,
		});

		next();
	};
};
