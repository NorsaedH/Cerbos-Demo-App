import type { IClaim } from "@cerbos-hub-demo/shared";
import type { Where } from "chromadb";
import type { Request } from "express";
import { getResourceAccessFilter, type PlanResourcesResult } from "../../ai";
import { queryChroma } from "../../ai/vector-store";
import { prisma } from "../../db";
import type { Claim, User } from "../../generated/prisma/client";
import logger from "../../logger";
import { mapClaim } from "../../mappers";

type ClaimWithRelations = Claim & {
	owner: User;
	approvedBy: User | null;
};

export async function searchClaims(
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
	claims: IClaim[];
	queryPlan?: PlanResourcesResult;
}> {
	logger.info(`Searching claims with query: "${query}" for user ${user.id}`);

	// Get the authorization filter before querying the vector store
	const { where, isAllowed, queryPlan } = await getResourceAccessFilter(
		user,
		scope,
		"claims",
	);

	if (!isAllowed) {
		logger.info("User not authorized to view any claims");
		return {
			isAllowed,
			queryPlan,
			filter: where,
			claims: [],
		};
	}

	// Use RAG to find relevant claim IDs with authorization filtering applied at the vector store level
	const searchResults = await queryChroma(query, limit, where, "claims");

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
			claims: [],
		};
	}

	const claimIds = searchResults.ids[0];
	logger.info(`Found ${claimIds.length} authorized matches in vector DB`);

	// Fetch the actual claim records - no need for additional authorization filtering
	// since the vector store query already applied the authorization filter
	const claims = await prisma.claim.findMany({
		where: {
			id: {
				in: claimIds,
			},
		},
		include: {
			owner: true,
			approvedBy: true,
		},
	});

	// Sort results by relevance (same order as vector search results)
	const sortedClaims = claimIds
		.map((id) => claims.find((c) => c.id === id))
		.filter((claim): claim is ClaimWithRelations => claim !== undefined);

	logger.info(`Returning ${sortedClaims.length} claims`);

	return {
		isAllowed,
		queryPlan,
		filter: where,
		claims: sortedClaims.map(mapClaim),
	};
}
