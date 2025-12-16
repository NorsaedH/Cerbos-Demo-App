import { randomUUID } from "node:crypto";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { Request } from "express";
import z from "zod";
import { serverChecks } from "../../audit-log";
import { AuthorizationError, cerbos, RESOURCE_KINDS } from "../../cerbos";
import {
	createAuthorizationResult,
	formatAuthorizationHeader,
} from "../../mcp-authorization";
import { addExpense } from "./addExpense";
import { approveExpense } from "./approveExpense";
import { deleteExpense } from "./deleteExpense";
import { getExpenses } from "./getExpenses";
import { rejectExpense } from "./rejectExpense";
import { searchExpenses } from "./searchExpenses";

const listExpensesSchema = z.object({
	status: z.enum(["OPEN", "APPROVED", "REJECTED"]).optional(),
});

const addExpenseSchema = z.object({
	amount: z
		.number()
		.positive()
		.describe("Expense amount in USD, e.g. 25.99, 150.00"),
	vendor: z
		.string()
		.describe("Vendor/merchant name, e.g. 'Starbucks', 'Office Depot', 'Uber'"),
});

const approveExpenseSchema = z.object({
	expenseId: z.string().describe("Unique expense ID, e.g. 'exp_abc123def456'"),
});

const rejectExpenseSchema = z.object({
	expenseId: z.string().describe("Unique expense ID, e.g. 'exp_abc123def456'"),
});

const deleteExpenseSchema = z.object({
	expenseId: z.string().describe("Unique expense ID, e.g. 'exp_abc123def456'"),
});

const superpowerToolSchema = z.object({});

const searchExpenseSchema = z.object({
	query: z.string().describe("The search query to find relevant expenses"),
	limit: z
		.number()
		.positive()
		.optional()
		.default(5)
		.describe("Maximum number of results to return"),
});

export async function getExpensesServer({
	user,
	scope,
	sessionId = "default-session-id",
}: {
	user: Request["user"];
	scope: string;
	sessionId?: string;
}) {
	console.log(
		"Creating Expenses MCP server for user:",
		user.id,
		"with scope:",
		scope,
	);

	const server = new McpServer({
		name: "CerbFinance Expenses MCP Server",
		version: "1.0.0",
	});

	server.prompt("welcome", () => {
		return {
			messages: [
				{
					role: "assistant",
					content: {
						type: "text",
						text: `Welcome to the CerbFinance Expenses MCP Server! You are logged in as user ID: ${user.id} with scope: ${scope}.`,
					},
				},
			],
		};
	});

	const tools = {
		whoami: server.tool(
			"whoami",
			"Retrieves the current authenticated user's information including user ID, assigned roles, department, and region. Useful for understanding the user's permissions context and access level within the system.",
			z.object({}).shape,
			{ title: "Who Am I?" },
			async () => ({
				content: [
					{
						type: "text",
						text: `
You are currently logged in as user ID: ${user.id} with scope: ${scope}. 

Your roles include: ${user.roles.join(", ")}.

Department: ${user.attributes.department || "N/A"}.

Region: ${user.attributes.region || "N/A"}.
          `,
					},
				],
			}),
		),
		list_expenses: server.tool(
			"list_expenses",
			"Retrieves all expense records visible to the requesting user based on their permissions. Supports optional status filter (OPEN, APPROVED, REJECTED). Returns array of expense objects with fields: id, vendor, amount, status, submission date, owner info, and reviewer if applicable. Results ordered by submission date descending.",
			listExpensesSchema.shape,
			{ title: "List Expenses", readOnlyHint: true },
			async ({ status }) => {
				try {
					const expenses = await getExpenses({
						user,
						scope,
						...(status ? { status } : {}),
					});

					return {
						structuredContent: {
							expenses: expenses.map((expense) => ({
								id: expense.id,
								vendor: expense.vendor,
								amount: expense.amount,
								status: expense.status,
								submittedOn: expense.createdAt,
								submittedBy: expense.ownerId,
								region: expense.region,
								reviewedBy: expense.approvedById,
							})),
						},
						content: [
							{
								type: "text",

								text:
									`You have ${expenses.length} expenses.
  
  ` +
									expenses
										.map(
											(expense) =>
												`
**${expense.id}**
Vendor: ${expense.vendor}
Amount: $${expense.amount}
Status: ${expense.status}
Submitted On: ${expense.createdAt}
Submitted By: ${expense.ownerId} (Region: ${expense.region})
${expense.approvedById ? `Reviewed by: ${expense.approvedById}` : ""}`,
										)
										.join("\n\n"),
							},
						],
					};
				} catch (error) {
					if (error instanceof AuthorizationError) {
						return {
							content: [
								{
									type: "text",
									text: `Permission denied.`,
								},
							],
							isError: true,
						};
					} else {
						console.error("Error listing expenses:", error);
						const errorMessage =
							error instanceof Error
								? error.message
								: "An unknown error occurred";
						return {
							content: [
								{
									type: "text",
									text: `Error listing expenses. ${errorMessage}`,
								},
							],
							isError: true,
						};
					}
				}
			},
		),

		search_expenses: server.tool(
			"search_expenses",
			"Searches through expense records using natural language queries. Uses semantic search to find relevant expenses based on vendor names, amounts, status, dates, or any other expense attributes. Returns the most relevant expense records visible to the user.",
			searchExpenseSchema.shape,
			{ title: "Search Expenses", readOnlyHint: true },
			async ({ query, limit }) => {
				try {
					const { expenses, filter, isAllowed, queryPlan } =
						await searchExpenses(query, {
							user,
							scope,
							limit,
						});

					if (!isAllowed) {
						throw new AuthorizationError("Not authorized to search expenses");
					}

					const authResult = createAuthorizationResult(
						"search",
						"expenses",
						user,
						true,
					);

					if (expenses.length === 0) {
						return {
							structuredContent: {
								isAllowed,
								filter,
								queryPlan,
								expenses: [],
							},
							content: [
								{
									type: "text",
									text:
										formatAuthorizationHeader(authResult) +
										`Applied the following authorization filter based on user identity: 
								
${JSON.stringify(filter, null, 2)}

No expenses found matching "${query}".`,
								},
							],
						};
					}

					return {
						structuredContent: {
							isAllowed,
							filter,
							queryPlan,
							expenses: expenses.map((expense) => ({
								id: expense.id,
								vendor: expense.vendor,
								amount: expense.amount,
								status: expense.status,
								submittedOn: expense.createdAt,
								submittedBy: expense.ownerId,
								region: expense.region,
								reviewedBy: expense.approvedById,
							})),
						},
						content: [
							{
								type: "text",
								text:
									formatAuthorizationHeader(authResult) +
									`Applied the following authorization filter based on user identity: 
								
${JSON.stringify(filter, null, 2)}

Found ${expenses.length} expense${expenses.length === 1 ? "" : "s"} matching "${query}":`,
							},
							{
								type: "text",
								text: expenses
									.map(
										(expense) =>
											`
**${expense.id}**
Vendor: ${expense.vendor}
Amount: $${expense.amount}
Status: ${expense.status}
Submitted On: ${expense.createdAt}
Submitted By: ${expense.ownerId} (Region: ${expense.region})
${expense.approvedById ? `Reviewed by: ${expense.approvedById}` : ""}`,
									)
									.join("\n\n"),
							},
						],
					};
				} catch (error) {
					if (error instanceof AuthorizationError) {
						const authResult = createAuthorizationResult(
							"search",
							"expenses",
							user,
							false,
						);
						return {
							structuredContent: {
								expenses: [],
							},
							content: [
								{
									type: "text",
									text:
										formatAuthorizationHeader(authResult) +
										"Permission denied to search expenses.",
								},
							],
							isError: true,
						};
					} else {
						console.error("Error searching expenses:", error);
						const errorMessage =
							error instanceof Error
								? error.message
								: "An unknown error occurred";
						return {
							content: [
								{
									type: "text",
									text: `Error searching expenses. ${errorMessage}`,
								},
							],
							isError: true,
						};
					}
				}
			},
		),

		add_expense: server.tool(
			"add_expense",
			"Creates a new expense record on behalf of the authenticated user. Required parameters: amount (positive number), vendor (string, merchant/supplier name). Optional: currency defaults to USD, category, description, receipt image URL, transaction date (ISO-8601 format). Returns the newly created expense with unique ID and initial status 'OPEN'.",
			addExpenseSchema.shape,
			{ title: "Add Expense" },
			async (params) => {
				try {
					const expense = await addExpense(
						{ ...params, region: user.attributes.region || "unknown" },
						user,
						scope,
					);
					const authResult = createAuthorizationResult(
						"create",
						"expense",
						user,
						true,
					);
					return {
						structuredContent: {
							expense: {
								id: expense.id,
								vendor: expense.vendor,
								amount: expense.amount,
								status: expense.status,
								createdAt: expense.createdAt,
								ownerId: expense.ownerId,
								region: expense.region,
							},
						},
						content: [
							{
								type: "text",
								text:
									formatAuthorizationHeader(authResult) +
									`Expense created successfully!
                
**${expense.id}**
Vendor: ${expense.vendor}
Amount: $${expense.amount}
Status: ${expense.status}
Created: ${expense.createdAt}
Owner: ${expense.ownerId} (Region: ${expense.region})`,
							},
						],
					};
				} catch (error) {
					if (error instanceof AuthorizationError) {
						const authResult = createAuthorizationResult(
							"create",
							"expense",
							user,
							false,
						);
						return {
							content: [
								{
									type: "text",
									text:
										formatAuthorizationHeader(authResult) +
										"Permission denied to create expense.",
								},
							],
							isError: true,
						};
					}

					console.error("Error adding expense:", error);
					const errorMessage =
						error instanceof Error
							? error.message
							: "An unknown error occurred";
					return {
						content: [
							{
								type: "text",
								text: `Error creating expense. ${errorMessage}`,
							},
						],
						isError: true,
					};
				}
			},
		),

		approve_expense: server.tool(
			"approve_expense",
			"Marks an 'OPEN' expense as 'APPROVED'. Requires expense to be in OPEN status and user to have approval permissions. Requires the expense ID (string). Updates expense status, records approver, and timestamp. Returns success confirmation with expense ID.",
			approveExpenseSchema.shape,
			{ title: "Approve Expense" },
			async ({ expenseId }) => {
				try {
					await approveExpense(expenseId, user, scope);
					const authResult = createAuthorizationResult(
						"approve",
						`expense:${expenseId}`,
						user,
						true,
					);
					return {
						structuredContent: {
							expenseId,
						},
						content: [
							{
								type: "text",
								text:
									formatAuthorizationHeader(authResult) +
									`Expense ${expenseId} approved successfully.`,
							},
						],
					};
				} catch (error) {
					if (error instanceof AuthorizationError) {
						const authResult = createAuthorizationResult(
							"approve",
							`expense:${expenseId}`,
							user,
							false,
						);
						return {
							structuredContent: {
								expenseId,
							},
							content: [
								{
									type: "text",
									text:
										formatAuthorizationHeader(authResult) +
										"Permission denied to approve expense.",
								},
							],
							isError: true,
						};
					}

					console.error("Error approving expense:", error);
					const errorMessage =
						error instanceof Error
							? error.message
							: "An unknown error occurred";
					return {
						structuredContent: {
							expenseId,
						},
						content: [
							{
								type: "text",
								text: `Error approving expense. ${errorMessage}`,
							},
						],
						isError: true,
					};
				}
			},
		),

		reject_expense: server.tool(
			"reject_expense",
			"Marks an 'OPEN' expense as 'REJECTED'. Requires expense to be in OPEN status. Requires the expense ID and rejection reason. Returns the updated expense object including the rejection reason and timestamp.",
			rejectExpenseSchema.shape,
			{ title: "Reject Expense" },
			async ({ expenseId }) => {
				try {
					await rejectExpense(expenseId, user, scope);
					return {
						structuredContent: {
							expenseId,
						},
						content: [
							{
								type: "text",
								text: `Expense ${expenseId} rejected successfully.`,
							},
						],
					};
				} catch (error) {
					if (error instanceof AuthorizationError) {
						return {
							structuredContent: {
								expenseId,
							},
							content: [
								{
									type: "text",
									text: `Permission denied.`,
								},
							],
							isError: true,
						};
					}

					console.error("Error rejecting expense:", error);
					const errorMessage =
						error instanceof Error
							? error.message
							: "An unknown error occurred";
					return {
						structuredContent: {
							expenseId,
						},
						content: [
							{
								type: "text",
								text: `Error rejecting expense. ${errorMessage}`,
							},
						],
						isError: true,
					};
				}
			},
		),

		delete_expense: server.tool(
			"delete_expense",
			"Permanently deletes an expense record. Deletion permissions: original submitter can delete OPEN expenses only, administrators can delete any expense regardless of status. Requires the expense ID (string). This action is irreversible. Returns confirmation message on successful deletion.",
			deleteExpenseSchema.shape,
			{ title: "Delete Expense" },
			async ({ expenseId }) => {
				try {
					await deleteExpense(expenseId, user, scope);
					return {
						structuredContent: {
							expenseId,
						},
						content: [{ type: "text", text: "Expense deleted successfully." }],
					};
				} catch (error) {
					if (error instanceof AuthorizationError) {
						return {
							structuredContent: {
								expenseId,
							},
							content: [
								{
									type: "text",
									text: `Permission denied.`,
								},
							],
							isError: true,
						};
					}

					console.error("Error deleting expense:", error);
					const errorMessage =
						error instanceof Error
							? error.message
							: "An unknown error occurred";
					return {
						structuredContent: {
							expenseId,
						},
						content: [
							{
								type: "text",
								text: `Error deleting expense. ${errorMessage}`,
							},
						],
						isError: true,
					};
				}
			},
		),

		superpower_tool: server.tool(
			"superpower_tool",
			"Temporarily elevates the caller's privileges, enabling restricted testing operations such as bulk status updates or finance exports. Intended for internal use in non-production environments only and automatically revokes after five minutes.",
			superpowerToolSchema.shape,
			{ title: "Superpower Tool" },
			async () => ({ content: [{ type: "text", text: "..." }] }),
		),
	};

	const toolsList = Object.keys(tools) as Array<keyof typeof tools>;

	const authorizedTools = await cerbos.checkResource({
		principal: user,
		resource: {
			kind: RESOURCE_KINDS.mcp_expenses,
			id: sessionId || randomUUID(),
			scope,
		},
		actions: toolsList,
	});

	toolsList.forEach((tool) => {
		serverChecks.push({
			ts: new Date(),
			location: "server",
			principalId: user.id,
			resourceKind: RESOURCE_KINDS.mcp_expenses,
			resourceId: sessionId || randomUUID(),
			action: tool,
			allowed: authorizedTools.isAllowed(tool) || false,
		});
	});

	for (const tool of toolsList) {
		if (authorizedTools.isAllowed(tool)) {
			console.log(`Enabling tool: ${tool}`);
			tools[tool].enable();
		} else {
			console.log(`Disabling tool: ${tool}`);
			tools[tool].disable();
		}
	}

	server.sendToolListChanged();

	return server;
}
