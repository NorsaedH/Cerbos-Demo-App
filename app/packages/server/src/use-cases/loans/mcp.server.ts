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
import { addLoan } from "./addLoan";
import { approveLoan } from "./approveLoan";
import { deleteLoan } from "./deleteLoan";
import { getLoans } from "./getLoans";
import { rejectLoan } from "./rejectLoan";
import { searchLoans } from "./searchLoans";

const listLoansSchema = z.object({
	status: z.enum(["PENDING", "APPROVED", "REJECTED"]).optional(),
});

const addLoanSchema = z.object({
	loanType: z
		.string()
		.describe("Type of loan, e.g. 'personal', 'mortgage', 'auto', 'business'"),
	amount: z
		.number()
		.positive()
		.describe("Loan amount in USD, e.g. 5000, 250000.00"),
	interestRate: z
		.number()
		.positive()
		.describe("Annual interest rate as percentage, e.g. 4.5, 7.25"),
	term: z.number().positive().describe("Loan term in months, e.g. 12, 36, 360"),
});

const approveLoanSchema = z.object({
	loanId: z.string().describe("Unique loan ID, e.g. 'loan_abc123def456'"),
});

const rejectLoanSchema = z.object({
	loanId: z.string().describe("Unique loan ID, e.g. 'loan_abc123def456'"),
});

const deleteLoanSchema = z.object({
	loanId: z.string().describe("Unique loan ID, e.g. 'loan_abc123def456'"),
});

const superpowerToolSchema = z.object({});

const searchLoanSchema = z.object({
	query: z.string().describe("The search query to find relevant loans"),
	limit: z
		.number()
		.positive()
		.optional()
		.default(5)
		.describe("Maximum number of results to return"),
});

export async function getLoansServer({
	user,
	scope,
	sessionId = "default-session-id",
}: {
	user: Request["user"];
	scope: string;
	sessionId?: string;
}) {
	console.log(
		"Creating Loans MCP server for user:",
		user.id,
		"with scope:",
		scope,
	);

	const server = new McpServer({
		name: "CerbFinance Loans MCP Server",
		version: "1.0.0",
	});

	server.prompt("welcome", () => {
		return {
			messages: [
				{
					role: "assistant",
					content: {
						type: "text",
						text: `Welcome to the CerbFinance Loans MCP Server! You are logged in as user ID: ${user.id} with scope: ${scope}.`,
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
		list_loans: server.tool(
			"list_loans",
			"Retrieves all loan applications visible to the requesting user based on their permissions. Supports optional status filter (PENDING, APPROVED, REJECTED). Returns array of loan objects with fields: id, loanType, amount, interestRate, term (months), status, submission date, owner info, and reviewer if applicable. Results ordered by submission date descending.",
			listLoansSchema.shape,
			{ title: "List Loans", readOnlyHint: true },
			async ({ status }) => {
				try {
					const loans = await getLoans({
						user,
						scope,
						...(status ? { status } : {}),
					});

					const authResult = createAuthorizationResult(
						"list",
						"loans",
						user,
						true,
					);
					return {
						structuredContent: {
							loans: loans.map((loan) => ({
								id: loan.id,
								loanType: loan.loanType,
								amount: loan.amount,
								interestRate: loan.interestRate,
								term: loan.term,
								status: loan.status,
								submittedOn: loan.createdAt,
								submittedBy: loan.ownerId,
								region: loan.region,
								...(loan.approvedById ? { reviewedBy: loan.approvedById } : {}),
							})),
						},
						content: [
							{
								type: "text",
								text:
									formatAuthorizationHeader(authResult) +
									`You have ${loans.length} loans.
  
  ` +
									loans
										.map(
											(loan) =>
												`
**${loan.id}**
Loan Type: ${loan.loanType}
Amount: $${loan.amount}
Interest Rate: ${loan.interestRate}%
Term: ${loan.term} months
Status: ${loan.status}
Submitted On: ${loan.createdAt}
Submitted By: ${loan.ownerId} (Region: ${loan.region})
${loan.approvedById ? `Reviewed by: ${loan.approvedById}` : ""}`,
										)
										.join("\n\n"),
							},
						],
					};
				} catch (error) {
					if (error instanceof AuthorizationError) {
						const authResult = createAuthorizationResult(
							"list",
							"loans",
							user,
							false,
						);
						return {
							structuredContent: {
								loans: [],
							},
							content: [
								{
									type: "text",
									text:
										formatAuthorizationHeader(authResult) +
										"Permission denied to list loans.",
								},
							],
							isError: true,
						};
					} else {
						console.error("Error listing loans:", error);
						const errorMessage =
							error instanceof Error
								? error.message
								: "An unknown error occurred";
						return {
							structuredContent: {
								loans: [],
							},
							content: [
								{
									type: "text",
									text: `Error listing loans. ${errorMessage}`,
								},
							],
							isError: true,
						};
					}
				}
			},
		),

		search_loans: server.tool(
			"search_loans",
			"Searches through loan records using natural language queries. Uses semantic search to find relevant loans based on loan types, amounts, interest rates, terms, status, dates, or any other loan attributes. Returns the most relevant loan records visible to the user.",
			searchLoanSchema.shape,
			{ title: "Search Loans", readOnlyHint: true },
			async ({ query, limit }) => {
				try {
					const { loans, filter, isAllowed, queryPlan } = await searchLoans(
						query,
						{
							user,
							scope,
							limit,
						},
					);

					if (!isAllowed) {
						throw new AuthorizationError("Not authorized to search loans");
					}

					const authResult = createAuthorizationResult(
						"search",
						"loans",
						user,
						true,
					);

					if (loans.length === 0) {
						return {
							structuredContent: {
								isAllowed,
								queryPlan,
								filter,
								loans: [],
							},
							content: [
								{
									type: "text",
									text: `Applied the following authorization filter based on user identity: 
								
${JSON.stringify(filter, null, 2)}`,
								},
								{
									type: "text",
									text: `No loans found matching "${query}".`,
								},
							],
						};
					}

					return {
						structuredContent: {
							isAllowed,
							queryPlan,
							filter,
							loans: loans.map((loan) => ({
								id: loan.id,
								loanType: loan.loanType,
								amount: loan.amount,
								interestRate: loan.interestRate,
								term: loan.term,
								status: loan.status,
								submittedOn: loan.createdAt,
								submittedBy: loan.ownerId,
								region: loan.region,
								...(loan.approvedById ? { reviewedBy: loan.approvedById } : {}),
							})),
						},
						content: [
							{
								type: "text",
								text:
									formatAuthorizationHeader(authResult) +
									`Applied the following authorization filter based on user identity: 
								
${JSON.stringify(filter, null, 2)}`,
							},
							{
								type: "text",
								text:
									`Found ${loans.length} loan${loans.length === 1 ? "" : "s"} matching "${query}":
  
  ` +
									loans
										.map(
											(loan) =>
												`
**${loan.id}**
Loan Type: ${loan.loanType}
Amount: $${loan.amount}
Interest Rate: ${loan.interestRate}%
Term: ${loan.term} months
Status: ${loan.status}
Submitted On: ${loan.createdAt}
Submitted By: ${loan.ownerId} (Region: ${loan.region})
${loan.approvedById ? `Reviewed by: ${loan.approvedById}` : ""}`,
										)
										.join("\n\n"),
							},
						],
					};
				} catch (error) {
					if (error instanceof AuthorizationError) {
						const authResult = createAuthorizationResult(
							"search",
							"loans",
							user,
							false,
						);
						return {
							structuredContent: {
								loans: [],
							},
							content: [
								{
									type: "text",
									text:
										formatAuthorizationHeader(authResult) +
										"Permission denied to search loans.",
								},
							],
							isError: true,
						};
					} else {
						console.error("Error searching loans:", error);
						const errorMessage =
							error instanceof Error
								? error.message
								: "An unknown error occurred";
						return {
							structuredContent: {
								loans: [],
							},
							content: [
								{
									type: "text",
									text: `Error searching loans. ${errorMessage}`,
								},
							],
							isError: true,
						};
					}
				}
			},
		),

		add_loan: server.tool(
			"add_loan",
			"Creates a new loan application on behalf of the authenticated user. Required parameters: loanType (string, e.g., 'personal', 'mortgage'), amount (positive number), interestRate (positive number as percentage), term (positive integer in months). Returns the newly created loan with unique ID, all provided details, and initial status 'PENDING'.",
			addLoanSchema.shape,
			{ title: "Add Loan" },
			async (params) => {
				try {
					const loan = await addLoan(
						{ ...params, region: user.attributes.region || "unknown" },
						user,
						scope,
					);
					const authResult = createAuthorizationResult(
						"create",
						"loan",
						user,
						true,
					);
					return {
						structuredContent: {
							loan: {
								id: loan.id,
								loanType: loan.loanType,
								amount: loan.amount,
								interestRate: loan.interestRate,
								term: loan.term,
								status: loan.status,
								createdAt: loan.createdAt,
								ownerId: loan.ownerId,
								region: loan.region,
							},
						},
						content: [
							{
								type: "text",
								text:
									formatAuthorizationHeader(authResult) +
									`Loan application created successfully!
                
**${loan.id}**
Loan Type: ${loan.loanType}
Amount: $${loan.amount}
Interest Rate: ${loan.interestRate}%
Term: ${loan.term} months
Status: ${loan.status}
Created: ${loan.createdAt}
Owner: ${loan.ownerId} (Region: ${loan.region})`,
							},
						],
					};
				} catch (error) {
					if (error instanceof AuthorizationError) {
						const authResult = createAuthorizationResult(
							"create",
							"loan",
							user,
							false,
						);
						return {
							content: [
								{
									type: "text",
									text:
										formatAuthorizationHeader(authResult) +
										"Permission denied to create loan.",
								},
							],
							isError: true,
						};
					}

					console.error("Error adding loan:", error);
					const errorMessage =
						error instanceof Error
							? error.message
							: "An unknown error occurred";
					return {
						content: [
							{
								type: "text",
								text: `Error creating loan application. ${errorMessage}`,
							},
						],
						isError: true,
					};
				}
			},
		),

		approve_loan: server.tool(
			"approve_loan",
			"Marks a 'PENDING' loan application as 'APPROVED'. Requires loan to be in PENDING status and user to have approval permissions. Requires the loan ID (string). Updates loan status, records approver, and timestamp. Returns success confirmation with loan ID.",
			approveLoanSchema.shape,
			{ title: "Approve Loan" },
			async ({ loanId }) => {
				try {
					await approveLoan(loanId, user, scope);
					const authResult = createAuthorizationResult(
						"approve",
						`loan:${loanId}`,
						user,
						true,
					);
					return {
						structuredContent: {
							loanId,
						},
						content: [
							{
								type: "text",
								text:
									formatAuthorizationHeader(authResult) +
									`Loan ${loanId} approved successfully.`,
							},
						],
					};
				} catch (error) {
					if (error instanceof AuthorizationError) {
						const authResult = createAuthorizationResult(
							"approve",
							`loan:${loanId}`,
							user,
							false,
						);
						return {
							structuredContent: {
								loanId,
							},
							content: [
								{
									type: "text",
									text:
										formatAuthorizationHeader(authResult) +
										"Permission denied to approve loan.",
								},
							],
							isError: true,
						};
					}

					console.error("Error approving loan:", error);
					const errorMessage =
						error instanceof Error
							? error.message
							: "An unknown error occurred";
					return {
						structuredContent: {
							loanId,
						},
						content: [
							{
								type: "text",
								text: `Error approving loan. ${errorMessage}`,
							},
						],
						isError: true,
					};
				}
			},
		),

		reject_loan: server.tool(
			"reject_loan",
			"Marks a 'PENDING' loan as 'REJECTED'. Requires loan to be in PENDING status. Requires the loan ID and rejection reason. Returns the updated loan object including the rejection reason and timestamp.",
			rejectLoanSchema.shape,
			{ title: "Reject Loan" },
			async ({ loanId }) => {
				try {
					await rejectLoan(loanId, user, scope);
					const authResult = createAuthorizationResult(
						"reject",
						`loan:${loanId}`,
						user,
						true,
					);
					return {
						structuredContent: {
							loanId,
						},
						content: [
							{
								type: "text",
								text:
									formatAuthorizationHeader(authResult) +
									`Loan ${loanId} rejected successfully.`,
							},
						],
					};
				} catch (error) {
					if (error instanceof AuthorizationError) {
						const authResult = createAuthorizationResult(
							"reject",
							`loan:${loanId}`,
							user,
							false,
						);
						return {
							structuredContent: {
								loanId,
							},
							content: [
								{
									type: "text",
									text:
										formatAuthorizationHeader(authResult) +
										"Permission denied to reject loan.",
								},
							],
							isError: true,
						};
					}

					console.error("Error rejecting loan:", error);
					const errorMessage =
						error instanceof Error
							? error.message
							: "An unknown error occurred";
					return {
						structuredContent: {
							loanId,
						},
						content: [
							{
								type: "text",
								text: `Error rejecting loan. ${errorMessage}`,
							},
						],
						isError: true,
					};
				}
			},
		),

		delete_loan: server.tool(
			"delete_loan",
			"Permanently deletes a loan application record. Deletion permissions: original submitter can delete PENDING loans only, administrators can delete any loan regardless of status. Requires the loan ID (string). This action is irreversible. Returns confirmation message on successful deletion.",
			deleteLoanSchema.shape,
			{ title: "Delete Loan" },
			async ({ loanId }) => {
				try {
					await deleteLoan(loanId, user, scope);
					const authResult = createAuthorizationResult(
						"delete",
						`loan:${loanId}`,
						user,
						true,
					);
					return {
						structuredContent: {
							loanId,
						},
						content: [
							{
								type: "text",
								text:
									formatAuthorizationHeader(authResult) +
									"Loan application deleted successfully.",
							},
						],
					};
				} catch (error) {
					if (error instanceof AuthorizationError) {
						const authResult = createAuthorizationResult(
							"delete",
							`loan:${loanId}`,
							user,
							false,
						);
						return {
							structuredContent: {
								loanId,
							},
							content: [
								{
									type: "text",
									text:
										formatAuthorizationHeader(authResult) +
										"Permission denied to delete loan.",
								},
							],
							isError: true,
						};
					}

					console.error("Error deleting loan:", error);
					const errorMessage =
						error instanceof Error
							? error.message
							: "An unknown error occurred";
					return {
						structuredContent: {
							loanId,
						},
						content: [
							{
								type: "text",
								text: `Error deleting loan application. ${errorMessage}`,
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
			kind: RESOURCE_KINDS.mcp_loans,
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
			resourceKind: RESOURCE_KINDS.mcp_loans,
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
