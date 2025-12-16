// LangChain imports

// Cerbos imports
import { PlanKind } from "@cerbos/core";
import type { Where } from "chromadb";
import { serverChecks } from "../audit-log";
import { cerbos, RESOURCE_KINDS } from "../cerbos";
import logger from "../logger";
// Application imports
import { mapOperand } from "./queryPlanMapper";

// Constants and types
export const PROMPT_CATEGORY = [
	"expenses",
	"claims",
	"patients",
	"loans",
	"transactions",
	"reports",
	"tax",
	"admin",
	"unknown",
] as const;
export type PROMPT_CATEGORY = (typeof PROMPT_CATEGORY)[number];

/**
 * Check resource access and build filter conditions based on authorization
 */
export type PlanResourcesResult = Awaited<
	ReturnType<(typeof cerbos)["planResources"]>
>;

export async function getResourceAccessFilter(
	user: Express.Request["user"],
	scope: string,
	vertical: string = "expenses",
): Promise<{
	where?: Where;
	isAllowed: boolean;
	queryPlan: PlanResourcesResult;
}> {
	// Get the appropriate resource kind based on vertical
	const getResourceKind = (vertical: string) => {
		switch (vertical) {
			case "loans":
				return RESOURCE_KINDS.loan;
			case "claims":
				return RESOURCE_KINDS.claim;
			case "patients":
				return RESOURCE_KINDS.patient;
			case "transactions":
				return RESOURCE_KINDS.transaction;
			default:
				return RESOURCE_KINDS.expense;
		}
	};

	const resourceKind = getResourceKind(vertical);
	const authorization: PlanResourcesResult = await cerbos.planResources({
		principal: {
			id: user.id,
			roles: user.roles,
			attr: user.attributes,
		},
		resource: {
			kind: resourceKind,
			scope: scope,
		},
		action: "view",
	});

	logger.info(
		`Plan resources result for user ${user.id} on ${resourceKind}: ${JSON.stringify(
			authorization,
		)}`,
	);

	let where: Where | undefined;
	let isAllowed = false;

	switch (authorization.kind) {
		case PlanKind.ALWAYS_ALLOWED:
			isAllowed = true;
			break;

		case PlanKind.ALWAYS_DENIED:
			isAllowed = false;
			break;

		case PlanKind.CONDITIONAL:
			isAllowed = true;
			where = mapOperand(authorization.condition, (field) =>
				field
					.replace("request.resource.attr.", "")
					.replace("request.resource.scope", "scope"),
			);
			break;
	}

	// Record the resource access check
	serverChecks.push({
		ts: new Date(),
		location: "ai-llm",
		principalId: user.id,
		resourceKind: resourceKind,
		resourceId: "AI-AGENT-LIST",
		action: "view",
		allowed: isAllowed,
	});

	// Only include 'where' property when it's defined
	return {
		...(where !== undefined && { where }),
		isAllowed,
		queryPlan: authorization,
	};
}
