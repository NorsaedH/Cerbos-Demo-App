import type { ILoan } from "@cerbos-hub-demo/shared";
import type { Where } from "chromadb";
import type { Request } from "express";
import { getResourceAccessFilter, type PlanResourcesResult } from "../../ai";
import { queryChroma } from "../../ai/vector-store";
import { prisma } from "../../db";
import type { Loan, User } from "../../generated/prisma/client";
import logger from "../../logger";
import { mapLoan } from "../../mappers";

type LoanWithRelations = Loan & {
	owner: User;
	approvedBy: User | null;
};

export async function searchLoans(
	query: string,
	{
		user,
		scope,
		limit = 5,
	}: {
		user: Request["user"];
		scope: string;
		limit?: number;
	},
): Promise<{
	isAllowed: boolean;
	filter: Where | undefined;
	queryPlan?: PlanResourcesResult;
	loans: ILoan[];
}> {
	logger.info(`Searching loans with query: "${query}" for user ${user.id}`);

	// Get the authorization filter before querying the vector store
	const { where, isAllowed, queryPlan } = await getResourceAccessFilter(
		user,
		scope,
		"loans",
	);

	if (!isAllowed) {
		logger.info("User not authorized to view any loans");
		return {
			isAllowed,
			queryPlan,
			filter: where,
			loans: [],
		};
	}

	// Use RAG to find relevant loan IDs with authorization filtering applied at the vector store level
	const searchResults = await queryChroma(query, limit, where, "loans");

	if (
		!searchResults.ids ||
		!searchResults.ids[0] ||
		searchResults.ids[0].length === 0
	) {
		logger.info("No results found in vector search");
		return {
			isAllowed,
			queryPlan,
			filter: where,
			loans: [],
		};
	}

	const loanIds = searchResults.ids[0];
	logger.info(`Found ${loanIds.length} authorized matches in vector DB`);

	// Fetch the actual loan records - no need for additional authorization filtering
	// since the vector store query already applied the authorization filter
	const loans = await prisma.loan.findMany({
		where: {
			id: {
				in: loanIds,
			},
		},
		include: {
			owner: true,
			approvedBy: true,
		},
	});

	// Sort results by relevance (same order as vector search results)
	const sortedLoans = loanIds
		.map((id) => loans.find((l) => l.id === id))
		.filter((loan): loan is LoanWithRelations => loan !== undefined);

	logger.info(`Returning ${sortedLoans.length} loans`);

	return {
		isAllowed,
		queryPlan,
		filter: where,
		loans: sortedLoans.map(mapLoan),
	};
}
