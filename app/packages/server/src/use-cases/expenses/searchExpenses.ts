import type { IExpense } from "@cerbos-hub-demo/shared";
import type { Where } from "chromadb";
import type { Request } from "express";
import { getResourceAccessFilter, type PlanResourcesResult } from "../../ai";
import { queryChroma } from "../../ai/vector-store";
import { prisma } from "../../db";
import type { Expense, User } from "../../generated/prisma/client";
import logger from "../../logger";
import { mapExpense } from "../../mappers";

type ExpenseWithRelations = Expense & {
	owner: User;
	approvedBy: User | null;
};

export async function searchExpenses(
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
	expenses: IExpense[];
}> {
	logger.info(`Searching expenses with query: "${query}" for user ${user.id}`);

	// Get the authorization filter before querying the vector store
	const { where, isAllowed, queryPlan } = await getResourceAccessFilter(
		user,
		scope,
		"expenses",
	);

	logger.info(
		`Authorization filter for user ${user.id}: ${JSON.stringify(where)}`,
	);

	if (!isAllowed) {
		logger.info("User not authorized to view any expenses");
		return {
			isAllowed,
			filter: where,
			queryPlan,
			expenses: [],
		};
	}

	// Use RAG to find relevant expense IDs with authorization filtering applied at the vector store level
	const searchResults = await queryChroma(query, limit, where, "expenses");

	if (
		!searchResults.ids ||
		!searchResults.ids[0] ||
		searchResults.ids[0].length === 0
	) {
		logger.info("No results found in vector search");
		return {
			isAllowed,
			filter: where,
			queryPlan,
			expenses: [],
		};
	}

	const expenseIds = searchResults.ids[0];
	logger.info(`Found ${expenseIds.length} authorized matches in vector DB`);

	// Fetch the actual expense records - no need for additional authorization filtering
	// since the vector store query already applied the authorization filter
	const expenses = await prisma.expense.findMany({
		where: {
			id: {
				in: expenseIds,
			},
		},
		include: {
			owner: true,
			approvedBy: true,
		},
	});

	// Sort results by relevance (same order as vector search results)
	const sortedExpenses = expenseIds
		.map((id) => expenses.find((e) => e.id === id))
		.filter(
			(expense): expense is ExpenseWithRelations => expense !== undefined,
		);

	logger.info(`Returning ${sortedExpenses.length} expenses`);

	return {
		isAllowed,
		filter: where,
		queryPlan,
		expenses: sortedExpenses.map(mapExpense),
	};
}
