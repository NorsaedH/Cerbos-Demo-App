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
import { addClaim } from "./addClaim";
import { approveClaim } from "./approveClaim";
import { deleteClaim } from "./deleteClaim";
import { getClaims } from "./getClaims";
import { rejectClaim } from "./rejectClaim";
import { searchClaims } from "./searchClaims";

const listClaimsSchema = z.object({
	status: z
		.enum(["SUBMITTED", "UNDER_REVIEW", "APPROVED", "REJECTED"])
		.optional(),
});

const addClaimSchema = z.object({
	claimType: z
		.string()
		.describe(
			"Type of claim, e.g. 'medical', 'auto', 'property', 'dental', 'vision'",
		),
	amount: z
		.number()
		.positive()
		.describe("Claim amount in USD, e.g. 1500.00, 850.75"),
	incidentDate: z
		.string()
		.describe(
			"Date of incident in ISO-8601 format, e.g. '2024-01-15T10:30:00Z'",
		)
		.transform((val) => new Date(val)),
});

const approveClaimSchema = z.object({
	claimId: z.string().describe("Unique claim ID, e.g. 'claim_abc123def456'"),
});

const rejectClaimSchema = z.object({
	claimId: z.string().describe("Unique claim ID, e.g. 'claim_abc123def456'"),
});

const deleteClaimSchema = z.object({
	claimId: z.string().describe("Unique claim ID, e.g. 'claim_abc123def456'"),
});

const superpowerToolSchema = z.object({});

const searchClaimSchema = z.object({
	query: z.string().describe("The search query to find relevant claims"),
	limit: z
		.number()
		.positive()
		.optional()
		.default(5)
		.describe("Maximum number of results to return"),
});

export async function getClaimsServer({
	user,
	scope,
	sessionId = "default-session-id",
}: {
	user: Request["user"];
	scope: string;
	sessionId?: string;
}) {
	console.log(
		"Creating Claims MCP server for user:",
		user.id,
		"with scope:",
		scope,
	);

	const server = new McpServer({
		name: "CerbFinance Claims MCP Server",
		version: "1.0.0",
	});

	server.prompt("welcome", () => {
		return {
			messages: [
				{
					role: "assistant",
					content: {
						type: "text",
						text: `Welcome to the CerbFinance Claims MCP Server! You are logged in as user ID: ${user.id} with scope: ${scope}.`,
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
		list_claims: server.tool(
			"list_claims",
			"Retrieves all insurance/medical claims visible to the requesting user based on their permissions. Supports optional status filter (SUBMITTED, UNDER_REVIEW, APPROVED, REJECTED). Returns array of claim objects with fields: id, claimType, amount, incidentDate, status, submission date, owner info, and reviewer if applicable. Results ordered by submission date descending.",
			listClaimsSchema.shape,
			{ title: "List Claims", readOnlyHint: true },
			async ({ status }) => {
				try {
					const claims = await getClaims({
						user,
						scope,
						...(status ? { status } : {}),
					});

					return {
						structuredContent: {
							claims: claims.map((claim) => ({
								id: claim.id,
								claimType: claim.claimType,
								amount: claim.amount,
								incidentDate: claim.incidentDate,
								status: claim.status,
								submittedOn: claim.createdAt,
								submittedBy: claim.ownerId,
								region: claim.region,
								...(claim.approvedById
									? { reviewedBy: claim.approvedById }
									: {}),
							})),
						},
						content: [
							{
								type: "text",
								text:
									`You have ${claims.length} claims.
  
  ` +
									claims
										.map(
											(claim) =>
												`
**${claim.id}**
Claim Type: ${claim.claimType}
Amount: $${claim.amount}
Incident Date: ${claim.incidentDate}
Status: ${claim.status}
Submitted On: ${claim.createdAt}
Submitted By: ${claim.ownerId} (Region: ${claim.region})
${claim.approvedById ? `Reviewed by: ${claim.approvedById}` : ""}`,
										)
										.join("\n\n"),
							},
						],
					};
				} catch (error) {
					if (error instanceof AuthorizationError) {
						return {
							structuredContent: {
								claims: [],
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
						console.error("Error listing claims:", error);
						const errorMessage =
							error instanceof Error
								? error.message
								: "An unknown error occurred";
						return {
							structuredContent: {
								claims: [],
							},
							content: [
								{
									type: "text",
									text: `Error listing claims. ${errorMessage}`,
								},
							],
							isError: true,
						};
					}
				}
			},
		),

		search_claims: server.tool(
			"search_claims",
			"Searches through claim records using natural language queries. Uses semantic search to find relevant claims based on claim types, amounts, status, dates, incident details, or any other claim attributes. Returns the most relevant claim records visible to the user.",
			searchClaimSchema.shape,
			{ title: "Search Claims", readOnlyHint: true },
			async ({ query, limit }) => {
				try {
					const { claims, filter, isAllowed, queryPlan } = await searchClaims(
						query,
						{
							user,
							scope,
							limit,
						},
					);

					if (!isAllowed) {
						throw new AuthorizationError("Not authorized to search claims");
					}

					if (claims.length === 0) {
						return {
							structuredContent: {
								queryPlan,
								isAllowed,
								filter,
								claims: [],
							},
							content: [
								{
									type: "text",
									text: `Applied the following authorization filter based on user identity: 
								
${JSON.stringify(filter, null, 2)}`,
								},
								{
									type: "text",
									text: `No claims found matching "${query}".`,
								},
							],
						};
					}

					return {
						structuredContent: {
							isAllowed,
							queryPlan,
							filter,
							claims: claims.map((claim) => ({
								id: claim.id,
								claimType: claim.claimType,
								amount: claim.amount,
								incidentDate: claim.incidentDate,
								status: claim.status,
								submittedOn: claim.createdAt,
								submittedBy: claim.ownerId,
								region: claim.region,
								...(claim.approvedById
									? { reviewedBy: claim.approvedById }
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
									`Found ${claims.length} claim${claims.length === 1 ? "" : "s"} matching "${query}":
  
  ` +
									claims
										.map(
											(claim) =>
												`
**${claim.id}**
Claim Type: ${claim.claimType}
Amount: $${claim.amount}
Incident Date: ${claim.incidentDate}
Status: ${claim.status}
Submitted On: ${claim.createdAt}
Submitted By: ${claim.ownerId} (Region: ${claim.region})
${claim.approvedById ? `Reviewed by: ${claim.approvedById}` : ""}`,
										)
										.join("\n\n"),
							},
						],
					};
				} catch (error) {
					if (error instanceof AuthorizationError) {
						return {
							structuredContent: {
								claims: [],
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
						console.error("Error searching claims:", error);
						const errorMessage =
							error instanceof Error
								? error.message
								: "An unknown error occurred";
						return {
							structuredContent: {
								claims: [],
							},
							content: [
								{
									type: "text",
									text: `Error searching claims. ${errorMessage}`,
								},
							],
							isError: true,
						};
					}
				}
			},
		),

		add_claim: server.tool(
			"add_claim",
			"Creates a new insurance/medical claim on behalf of the authenticated user. Required parameters: claimType (string, e.g., 'medical', 'property', 'auto'), amount (positive number for claim value), incidentDate (ISO-8601 date string when incident occurred). Returns the newly created claim with unique ID and initial status 'SUBMITTED'.",
			addClaimSchema.shape,
			{ title: "Add Claim" },
			async (params) => {
				try {
					const claim = await addClaim(
						{
							...params,
							incidentDate: params.incidentDate.toISOString(),
							region: user.attributes.region || "unknown",
						},
						user,
						scope,
					);
					const authResult = createAuthorizationResult(
						"create",
						"claim",
						user,
						true,
					);
					return {
						structuredContent: {
							claim: {
								id: claim.id,
								claimType: claim.claimType,
								amount: claim.amount,
								incidentDate: claim.incidentDate,
								status: claim.status,
								createdAt: claim.createdAt,
								ownerId: claim.ownerId,
								region: claim.region,
							},
						},
						content: [
							{
								type: "text",
								text:
									formatAuthorizationHeader(authResult) +
									`Claim created successfully!
                
**${claim.id}**
Claim Type: ${claim.claimType}
Amount: $${claim.amount}
Incident Date: ${claim.incidentDate}
Status: ${claim.status}
Created: ${claim.createdAt}
Owner: ${claim.ownerId} (Region: ${claim.region})`,
							},
						],
					};
				} catch (error) {
					if (error instanceof AuthorizationError) {
						const authResult = createAuthorizationResult(
							"create",
							"claim",
							user,
							false,
						);
						return {
							content: [
								{
									type: "text",
									text:
										formatAuthorizationHeader(authResult) +
										"Permission denied to create claim.",
								},
							],
							isError: true,
						};
					}

					console.error("Error adding claim:", error);
					const errorMessage =
						error instanceof Error
							? error.message
							: "An unknown error occurred";
					return {
						content: [
							{
								type: "text",
								text: `Error creating claim. ${errorMessage}`,
							},
						],
						isError: true,
					};
				}
			},
		),

		approve_claim: server.tool(
			"approve_claim",
			"Marks a 'SUBMITTED' or 'UNDER_REVIEW' claim as 'APPROVED'. Requires claim to be in eligible status and user to have approval permissions. Requires the claim ID (string). Updates claim status, records approver, and timestamp. Returns success confirmation with claim ID.",
			approveClaimSchema.shape,
			{ title: "Approve Claim" },
			async ({ claimId }) => {
				try {
					await approveClaim(claimId, user, scope);
					return {
						structuredContent: {
							claimId,
						},
						content: [
							{
								type: "text",
								text: `Claim ${claimId} approved successfully.`,
							},
						],
					};
				} catch (error) {
					if (error instanceof AuthorizationError) {
						return {
							structuredContent: {
								claimId,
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

					console.error("Error approving claim:", error);
					const errorMessage =
						error instanceof Error
							? error.message
							: "An unknown error occurred";
					return {
						structuredContent: {
							claimId,
						},
						content: [
							{
								type: "text",
								text: `Error approving claim. ${errorMessage}`,
							},
						],
						isError: true,
					};
				}
			},
		),

		reject_claim: server.tool(
			"reject_claim",
			"Marks a 'SUBMITTED' or 'UNDER_REVIEW' claim as 'REJECTED'. Requires claim to be in eligible status and user to have review permissions. Requires the claim ID (string) and rejection reason. Updates claim status, records reviewer, and timestamp. Returns success confirmation with claim ID.",
			rejectClaimSchema.shape,
			{ title: "Reject Claim" },
			async ({ claimId }) => {
				try {
					await rejectClaim(claimId, user, scope);
					return {
						structuredContent: {
							claimId,
						},
						content: [
							{
								type: "text",
								text: `Claim ${claimId} rejected successfully.`,
							},
						],
					};
				} catch (error) {
					if (error instanceof AuthorizationError) {
						return {
							structuredContent: {
								claimId,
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

					console.error("Error rejecting claim:", error);
					const errorMessage =
						error instanceof Error
							? error.message
							: "An unknown error occurred";
					return {
						structuredContent: {
							claimId,
						},
						content: [
							{
								type: "text",
								text: `Error rejecting claim. ${errorMessage}`,
							},
						],
						isError: true,
					};
				}
			},
		),

		delete_claim: server.tool(
			"delete_claim",
			"Permanently deletes a claim record. Deletion permissions: original submitter can delete SUBMITTED claims only, administrators can delete any claim regardless of status. Requires the claim ID (string). This action is irreversible. Returns confirmation message on successful deletion.",
			deleteClaimSchema.shape,
			{ title: "Delete Claim" },
			async ({ claimId }) => {
				try {
					await deleteClaim(claimId, user, scope);
					return {
						structuredContent: {
							claimId,
						},
						content: [{ type: "text", text: "Claim deleted successfully." }],
					};
				} catch (error) {
					if (error instanceof AuthorizationError) {
						return {
							structuredContent: {
								claimId,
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

					console.error("Error deleting claim:", error);
					const errorMessage =
						error instanceof Error
							? error.message
							: "An unknown error occurred";
					return {
						structuredContent: {
							claimId,
						},
						content: [
							{
								type: "text",
								text: `Error deleting claim. ${errorMessage}`,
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
			kind: RESOURCE_KINDS.mcp_claims,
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
			resourceKind: RESOURCE_KINDS.mcp_claims,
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
