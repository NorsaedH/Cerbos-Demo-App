import type { ITransaction } from "@cerbos-hub-demo/shared";
import type { Where } from "chromadb";
import type { Request } from "express";
import { getResourceAccessFilter, type PlanResourcesResult } from "../../ai";
import { queryChroma } from "../../ai/vector-store";
import { prisma } from "../../db";
import type { Transaction, User } from "../../generated/prisma/client";
import logger from "../../logger";
import { mapTransaction } from "../../mappers";

type TransactionWithRelations = Transaction & {
	owner: User;
	approvedBy: User | null;
};

export async function searchTransactions(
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
	transactions: ITransaction[];
	queryPlan?: PlanResourcesResult;
}> {
	logger.info(
		`Searching transactions with query: "${query}" for user ${user.id}`,
	);

	// Get the authorization filter before querying the vector store
	const { where, isAllowed, queryPlan } = await getResourceAccessFilter(
		user,
		scope,
		"transactions",
	);

	if (!isAllowed) {
		logger.info("User not authorized to view any transactions");
		return {
			isAllowed,
			queryPlan,
			filter: where,
			transactions: [],
		};
	}

	// Use RAG to find relevant transaction IDs with authorization filtering applied at the vector store level
	const searchResults = await queryChroma(query, limit, where, "transactions");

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
			transactions: [],
		};
	}

	const transactionIds = searchResults.ids[0];
	logger.info(`Found ${transactionIds.length} authorized matches in vector DB`);

	// Fetch the actual transaction records - no need for additional authorization filtering
	// since the vector store query already applied the authorization filter
	const transactions = await prisma.transaction.findMany({
		where: {
			id: {
				in: transactionIds,
			},
		},
		include: {
			owner: true,
			approvedBy: true,
		},
	});

	// Sort results by relevance (same order as vector search results)
	const sortedTransactions = transactionIds
		.map((id) => transactions.find((t) => t.id === id))
		.filter(
			(transaction): transaction is TransactionWithRelations =>
				transaction !== undefined,
		);

	logger.info(`Returning ${sortedTransactions.length} transactions`);

	return {
		isAllowed,
		queryPlan,
		filter: where,
		transactions: sortedTransactions.map(mapTransaction),
	};
}
