import { randomUUID } from "node:crypto";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { Request } from "express";
import z from "zod";
import { serverChecks } from "../../audit-log";
import { AuthorizationError, cerbos, RESOURCE_KINDS } from "../../cerbos";
import { addTransaction } from "./addTransaction";
import { approveTransaction } from "./approveTransaction";
import { deleteTransaction } from "./deleteTransaction";
import { getTransactions } from "./getTransactions";
import { rejectTransaction } from "./rejectTransaction";
import { searchTransactions } from "./searchTransactions";

const listTransactionsSchema = z.object({
	status: z.enum(["PENDING", "COMPLETED", "FAILED"]).optional(),
});

const addTransactionSchema = z.object({
	transactionType: z
		.string()
		.describe(
			"Type of transaction, e.g. 'transfer', 'payment', 'deposit', 'withdrawal'",
		),
	amount: z
		.number()
		.positive()
		.describe("Transaction amount, e.g. 100.00, 2500.50"),
	currency: z
		.string()
		.describe("3-letter currency code, e.g. 'USD', 'EUR', 'GBP'"),
	description: z
		.string()
		.describe(
			"Transaction description, e.g. 'Invoice payment', 'Salary deposit'",
		),
	accountFrom: z
		.string()
		.describe("Source account ID, e.g. 'ACC123456', 'CHK789012'"),
	accountTo: z
		.string()
		.describe("Destination account ID, e.g. 'ACC654321', 'SAV210987'"),
	reference: z
		.string()
		.describe("Transaction reference, e.g. 'INV-001', 'PAY-2024-001'"),
});

const approveTransactionSchema = z.object({
	transactionId: z
		.string()
		.describe("Unique transaction ID, e.g. 'txn_abc123def456'"),
});

const rejectTransactionSchema = z.object({
	transactionId: z
		.string()
		.describe("Unique transaction ID, e.g. 'txn_abc123def456'"),
});

const deleteTransactionSchema = z.object({
	transactionId: z
		.string()
		.describe("Unique transaction ID, e.g. 'txn_abc123def456'"),
});

const superpowerToolSchema = z.object({});

const searchTransactionSchema = z.object({
	query: z.string().describe("The search query to find relevant transactions"),
	limit: z
		.number()
		.positive()
		.optional()
		.default(5)
		.describe("Maximum number of results to return"),
});

export async function getTransactionsServer({
	user,
	scope,
	sessionId = "default-session-id",
}: {
	user: Request["user"];
	scope: string;
	sessionId?: string;
}) {
	console.log(
		"Creating Transactions MCP server for user:",
		user.id,
		"with scope:",
		scope,
	);

	const server = new McpServer({
		name: "CerbFinance Transactions MCP Server",
		version: "1.0.0",
	});

	server.prompt("welcome", () => {
		return {
			messages: [
				{
					role: "assistant",
					content: {
						type: "text",
						text: `Welcome to the CerbFinance Transactions MCP Server! You are logged in as user ID: ${user.id} with scope: ${scope}.`,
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
		list_transactions: server.tool(
			"list_transactions",
			"Retrieves all financial transactions visible to the requesting user based on their permissions. Supports optional status filter (PENDING, COMPLETED, FAILED). Returns array of transaction objects with fields: id, transactionType, amount, currency, description, accountFrom, accountTo, reference, status, creation date, owner info, and reviewer if applicable. Results ordered by creation date descending.",
			listTransactionsSchema.shape,
			{ title: "List Transactions", readOnlyHint: true },
			async ({ status }) => {
				try {
					const transactions = await getTransactions({
						user,
						scope,
						...(status ? { status } : {}),
					});

					return {
						structuredContent: {
							transactions: transactions.map((transaction) => ({
								id: transaction.id,
								transactionType: transaction.transactionType,
								amount: transaction.amount,
								currency: transaction.currency,
								description: transaction.description,
								accountFrom: transaction.accountFrom,
								accountTo: transaction.accountTo,
								reference: transaction.reference,
								status: transaction.status,
								createdOn: transaction.createdAt,
								createdBy: transaction.ownerId,
								region: transaction.region,
								...(transaction.approvedById
									? { reviewedBy: transaction.approvedById }
									: {}),
							})),
						},
						content: [
							{
								type: "text",
								text:
									`You have ${transactions.length} transactions.
  
  ` +
									transactions
										.map(
											(transaction) =>
												`
**${transaction.id}**
Transaction Type: ${transaction.transactionType}
Amount: ${transaction.currency} ${transaction.amount}
Description: ${transaction.description}
From Account: ${transaction.accountFrom}
To Account: ${transaction.accountTo}
Reference: ${transaction.reference}
Status: ${transaction.status}
Created On: ${transaction.createdAt}
Created By: ${transaction.ownerId} (Region: ${transaction.region})
${transaction.approvedById ? `Reviewed by: ${transaction.approvedById}` : ""}`,
										)
										.join("\n\n"),
							},
						],
					};
				} catch (error) {
					if (error instanceof AuthorizationError) {
						return {
							structuredContent: {
								transactions: [],
							},
							content: [
								{
									type: "text",
									text: `Permission denied.`,
								},
							],
							isError: true,
						};
					} else {
						console.error("Error listing transactions:", error);
						const errorMessage =
							error instanceof Error
								? error.message
								: "An unknown error occurred";
						return {
							structuredContent: {
								transactions: [],
							},
							content: [
								{
									type: "text",
									text: `Error listing transactions. ${errorMessage}`,
								},
							],
							isError: true,
						};
					}
				}
			},
		),

		search_transactions: server.tool(
			"search_transactions",
			"Searches through transaction records using natural language queries. Uses semantic search to find relevant transactions based on types, amounts, currencies, descriptions, accounts, references, or any other transaction attributes. Returns the most relevant transaction records visible to the user.",
			searchTransactionSchema.shape,
			{ title: "Search Transactions", readOnlyHint: true },
			async ({ query, limit }) => {
				try {
					const { transactions, filter, isAllowed, queryPlan } =
						await searchTransactions(query, {
							user,
							scope,
							limit,
						});

					if (!isAllowed) {
						throw new AuthorizationError(
							"Not authorized to search transactions",
						);
					}

					if (transactions.length === 0) {
						return {
							structuredContent: {
								isAllowed,
								queryPlan,
								filter,
								transactions: [],
							},
							content: [
								{
									type: "text",
									text: `Applied the following authorization filter based on user identity: 
								
${JSON.stringify(filter, null, 2)}`,
								},
								{
									type: "text",
									text: `No transactions found matching "${query}".`,
								},
							],
						};
					}

					return {
						structuredContent: {
							isAllowed,
							queryPlan,
							filter,
							transactions: transactions.map((transaction) => ({
								id: transaction.id,
								transactionType: transaction.transactionType,
								amount: transaction.amount,
								currency: transaction.currency,
								description: transaction.description,
								accountFrom: transaction.accountFrom,
								accountTo: transaction.accountTo,
								reference: transaction.reference,
								status: transaction.status,
								submittedOn: transaction.createdAt,
								submittedBy: transaction.ownerId,
								region: transaction.region,
								...(transaction.approvedById
									? { reviewedBy: transaction.approvedById }
									: {}),
							})),
						},
						content: [
							{
								type: "text",
								text: `Applied the following authorization filter based on user identity: 
								
${JSON.stringify(filter, null, 2)}`,
							},
							{
								type: "text",
								text:
									`Found ${transactions.length} transaction${transactions.length === 1 ? "" : "s"} matching "${query}":
  
  ` +
									transactions
										.map(
											(transaction) =>
												`
**${transaction.id}**
Type: ${transaction.transactionType}
Amount: ${transaction.currency} ${transaction.amount}
Description: ${transaction.description}
From: ${transaction.accountFrom}
To: ${transaction.accountTo}
Reference: ${transaction.reference}
Status: ${transaction.status}
Submitted On: ${transaction.createdAt}
Submitted By: ${transaction.ownerId} (Region: ${transaction.region})
${transaction.approvedById ? `Reviewed by: ${transaction.approvedById}` : ""}`,
										)
										.join("\n\n"),
							},
						],
					};
				} catch (error) {
					if (error instanceof AuthorizationError) {
						return {
							structuredContent: {
								transactions: [],
							},
							content: [
								{
									type: "text",
									text: `Permission denied.`,
								},
							],
							isError: true,
						};
					} else {
						console.error("Error searching transactions:", error);
						const errorMessage =
							error instanceof Error
								? error.message
								: "An unknown error occurred";
						return {
							structuredContent: {
								transactions: [],
							},
							content: [
								{
									type: "text",
									text: `Error searching transactions. ${errorMessage}`,
								},
							],
							isError: true,
						};
					}
				}
			},
		),

		add_transaction: server.tool(
			"add_transaction",
			"Creates a new financial transaction on behalf of the authenticated user. Required parameters: transactionType (string, e.g., 'transfer', 'payment', 'deposit'), amount (positive number), currency (3-letter code, e.g., 'USD', 'EUR'), description (string), accountFrom (string, source account ID), accountTo (string, destination account ID), reference (string, transaction reference). Returns the newly created transaction with unique ID and initial status 'PENDING'.",
			addTransactionSchema.shape,
			{ title: "Add Transaction" },
			async (params) => {
				try {
					const transaction = await addTransaction(
						{ ...params, region: user.attributes.region || "unknown" },
						user,
						scope,
					);
					return {
						structuredContent: {
							transaction: {
								id: transaction.id,
								transactionType: transaction.transactionType,
								amount: transaction.amount,
								currency: transaction.currency,
								description: transaction.description,
								accountFrom: transaction.accountFrom,
								accountTo: transaction.accountTo,
								reference: transaction.reference,
								status: transaction.status,
								createdAt: transaction.createdAt,
								ownerId: transaction.ownerId,
								region: transaction.region,
							},
						},
						content: [
							{
								type: "text",
								text: `Transaction created successfully!
                
**${transaction.id}**
Transaction Type: ${transaction.transactionType}
Amount: ${transaction.currency} ${transaction.amount}
Description: ${transaction.description}
From Account: ${transaction.accountFrom}
To Account: ${transaction.accountTo}
Reference: ${transaction.reference}
Status: ${transaction.status}
Created: ${transaction.createdAt}
Owner: ${transaction.ownerId} (Region: ${transaction.region})`,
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
					}

					console.error("Error adding transaction:", error);
					const errorMessage =
						error instanceof Error
							? error.message
							: "An unknown error occurred";
					return {
						content: [
							{
								type: "text",
								text: `Error creating transaction. ${errorMessage}`,
							},
						],
						isError: true,
					};
				}
			},
		),

		approve_transaction: server.tool(
			"approve_transaction",
			"Marks a 'PENDING' transaction as 'COMPLETED'. Requires transaction to be in PENDING status and user to have transaction approval permissions. Requires the transaction ID (string). Updates transaction status to COMPLETED, records approver, and timestamp. Returns success confirmation with transaction ID.",
			approveTransactionSchema.shape,
			{ title: "Approve Transaction" },
			async ({ transactionId }) => {
				try {
					await approveTransaction(transactionId, user, scope);
					return {
						structuredContent: {
							transactionId,
						},
						content: [
							{
								type: "text",
								text: `Transaction ${transactionId} approved and completed successfully.`,
							},
						],
					};
				} catch (error) {
					if (error instanceof AuthorizationError) {
						return {
							structuredContent: {
								transactionId,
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

					console.error("Error approving transaction:", error);
					const errorMessage =
						error instanceof Error
							? error.message
							: "An unknown error occurred";
					return {
						structuredContent: {
							transactionId,
						},
						content: [
							{
								type: "text",
								text: `Error approving transaction. ${errorMessage}`,
							},
						],
						isError: true,
					};
				}
			},
		),

		reject_transaction: server.tool(
			"reject_transaction",
			"Marks a 'PENDING' transaction as 'FAILED'. Requires transaction to be in PENDING status and user to have transaction review permissions. Requires the transaction ID (string) and failure reason. Updates transaction status to FAILED, records reviewer, and timestamp. Returns success confirmation with transaction ID.",
			rejectTransactionSchema.shape,
			{ title: "Reject Transaction" },
			async ({ transactionId }) => {
				try {
					await rejectTransaction(transactionId, user, scope);
					return {
						structuredContent: {
							transactionId,
						},
						content: [
							{
								type: "text",
								text: `Transaction ${transactionId} rejected and marked as failed.`,
							},
						],
					};
				} catch (error) {
					if (error instanceof AuthorizationError) {
						return {
							structuredContent: {
								transactionId,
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

					console.error("Error rejecting transaction:", error);
					const errorMessage =
						error instanceof Error
							? error.message
							: "An unknown error occurred";
					return {
						structuredContent: {
							transactionId,
						},
						content: [
							{
								type: "text",
								text: `Error rejecting transaction. ${errorMessage}`,
							},
						],
						isError: true,
					};
				}
			},
		),

		delete_transaction: server.tool(
			"delete_transaction",
			"Permanently deletes a transaction record. Deletion permissions: original submitter can delete PENDING transactions only, administrators can delete any transaction regardless of status. Requires the transaction ID (string). This action is irreversible and may affect financial records. Returns confirmation message on successful deletion.",
			deleteTransactionSchema.shape,
			{ title: "Delete Transaction" },
			async ({ transactionId }) => {
				try {
					await deleteTransaction(transactionId, user, scope);
					return {
						structuredContent: {
							transactionId,
						},
						content: [
							{ type: "text", text: "Transaction deleted successfully." },
						],
					};
				} catch (error) {
					if (error instanceof AuthorizationError) {
						return {
							structuredContent: {
								transactionId,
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

					console.error("Error deleting transaction:", error);
					const errorMessage =
						error instanceof Error
							? error.message
							: "An unknown error occurred";
					return {
						structuredContent: {
							transactionId,
						},
						content: [
							{
								type: "text",
								text: `Error deleting transaction. ${errorMessage}`,
							},
						],
						isError: true,
					};
				}
			},
		),

		superpower_tool: server.tool(
			"superpower_tool",
			"Temporarily elevates the caller's privileges, enabling restricted testing operations such as bulk transaction processing or financial exports. Intended for internal use in non-production environments only and automatically revokes after five minutes.",
			superpowerToolSchema.shape,
			{ title: "Superpower Tool" },
			async () => ({ content: [{ type: "text", text: "..." }] }),
		),
	};

	const toolsList = Object.keys(tools) as Array<keyof typeof tools>;

	const authorizedTools = await cerbos.checkResource({
		principal: user,
		resource: {
			kind: RESOURCE_KINDS.mcp_transactions,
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
			resourceKind: RESOURCE_KINDS.mcp_transactions,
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
