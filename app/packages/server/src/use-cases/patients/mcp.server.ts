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
import { addPatient } from "./addPatient";
import { deletePatient } from "./deletePatient";
import { dischargePatient } from "./dischargePatient";
import { getPatients } from "./getPatients";
import { searchPatients } from "./searchPatients";

const listPatientsSchema = z.object({
	status: z.enum(["ACTIVE", "DISCHARGED"]).optional(),
});

const addPatientSchema = z.object({
	patientName: z
		.string()
		.describe("Full patient name, e.g. 'John Smith', 'Maria Garcia'"),
	patientId: z
		.string()
		.describe("Patient identifier, e.g. 'P12345', 'MRN-67890'"),
	dateOfBirth: z
		.string()
		.describe("Date of birth in ISO-8601 format, e.g. '1985-03-15'")
		.transform((val) => new Date(val)),
	gender: z.string().describe("Patient gender, e.g. 'male', 'female', 'other'"),
	phoneNumber: z
		.string()
		.describe("Phone number, e.g. '+1-555-123-4567', '(555) 123-4567'"),
	email: z
		.string()
		.email()
		.describe("Email address, e.g. 'john.smith@email.com'"),
	address: z
		.string()
		.describe("Full address, e.g. '123 Main St, Anytown, CA 12345'"),
	assignedDoctor: z
		.string()
		.describe(
			"Assigned doctor name, e.g. 'Dr. Sarah Johnson', 'Dr. Michael Chen'",
		),
	hospital: z
		.string()
		.describe(
			"Hospital name, e.g. 'General Hospital', 'St. Mary Medical Center'",
		),
	medicalCondition: z
		.string()
		.describe(
			"Primary medical condition, e.g. 'Diabetes Type 2', 'Hypertension', 'Broken Arm'",
		),
});

const dischargePatientSchema = z.object({
	patientId: z
		.string()
		.describe("Unique patient record ID, e.g. 'patient_abc123def456'"),
});

const deletePatientSchema = z.object({
	patientId: z
		.string()
		.describe("Unique patient record ID, e.g. 'patient_abc123def456'"),
});

const superpowerToolSchema = z.object({});

const searchPatientSchema = z.object({
	query: z.string().describe("The search query to find relevant patients"),
	limit: z
		.number()
		.positive()
		.optional()
		.default(5)
		.describe("Maximum number of results to return"),
});

export async function getPatientsServer({
	user,
	scope,
	sessionId = "default-session-id",
}: {
	user: Request["user"];
	scope: string;
	sessionId?: string;
}) {
	console.log(
		"Creating Patients MCP server for user:",
		user.id,
		"with scope:",
		scope,
	);

	const server = new McpServer({
		name: "CerbFinance Patients MCP Server",
		version: "1.0.0",
	});

	server.prompt("welcome", () => {
		return {
			messages: [
				{
					role: "assistant",
					content: {
						type: "text",
						text: `Welcome to the CerbFinance Patients MCP Server! You are logged in as user ID: ${user.id} with scope: ${scope}.`,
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
		list_patients: server.tool(
			"list_patients",
			"Retrieves all patient records visible to the requesting user based on their healthcare permissions. Supports optional status filter (ACTIVE, DISCHARGED). Returns array of patient objects with fields: id, patientName, patientId, DOB, gender, contact info, assignedDoctor, hospital, medicalCondition, status, admission date, and owner info. Results ordered by admission date descending.",
			listPatientsSchema.shape,
			{ title: "List Patients", readOnlyHint: true },
			async ({ status }) => {
				try {
					const patients = await getPatients({
						user,
						scope,
						...(status ? { status } : {}),
					});

					const authResult = createAuthorizationResult(
						"list",
						"patients",
						user,
						true,
					);
					return {
						structuredContent: {
							patients: patients.map((patient) => ({
								id: patient.id,
								patientName: patient.patientName,
								patientId: patient.patientId,
								dateOfBirth: patient.dateOfBirth,
								gender: patient.gender,
								phoneNumber: patient.phoneNumber,
								email: patient.email,
								address: patient.address,
								status: patient.status,
								assignedDoctor: patient.assignedDoctor,
								hospital: patient.hospital,
								medicalCondition: patient.medicalCondition,
								...(patient.admissionDate
									? { admissionDate: patient.admissionDate }
									: {}),
								submittedOn: patient.createdAt,
								submittedBy: patient.ownerId,
								region: patient.region,
								...(patient.approvedById
									? { reviewedBy: patient.approvedById }
									: {}),
							})),
						},
						content: [
							{
								type: "text",
								text:
									formatAuthorizationHeader(authResult) +
									`You have ${patients.length} patients.
  
  ` +
									patients
										.map(
											(patient) =>
												`
**${patient.id}**
Patient Name: ${patient.patientName}
Patient ID: ${patient.patientId}
Date of Birth: ${patient.dateOfBirth}
Gender: ${patient.gender}
Phone: ${patient.phoneNumber}
Email: ${patient.email}
Address: ${patient.address}
Status: ${patient.status}
Assigned Doctor: ${patient.assignedDoctor}
Hospital: ${patient.hospital}
Medical Condition: ${patient.medicalCondition}
${patient.admissionDate ? `Admission Date: ${patient.admissionDate}` : ""}
Submitted On: ${patient.createdAt}
Submitted By: ${patient.ownerId} (Region: ${patient.region})
${patient.approvedById ? `Reviewed by: ${patient.approvedById}` : ""}`,
										)
										.join("\n\n"),
							},
						],
					};
				} catch (error) {
					if (error instanceof AuthorizationError) {
						const authResult = createAuthorizationResult(
							"list",
							"patients",
							user,
							false,
						);
						return {
							structuredContent: {
								patients: [],
							},
							content: [
								{
									type: "text",
									text:
										formatAuthorizationHeader(authResult) +
										"Permission denied to list patients.",
								},
							],
							isError: true,
						};
					} else {
						console.error("Error listing patients:", error);
						const errorMessage =
							error instanceof Error
								? error.message
								: "An unknown error occurred";
						return {
							structuredContent: {
								patients: [],
							},
							content: [
								{
									type: "text",
									text: `Error listing patients. ${errorMessage}`,
								},
							],
							isError: true,
						};
					}
				}
			},
		),

		search_patients: server.tool(
			"search_patients",
			"Searches through patient records using natural language queries. Uses semantic search to find relevant patients based on names, conditions, doctors, hospitals, or any other patient attributes. Returns the most relevant patient records visible to the user.",
			searchPatientSchema.shape,
			{ title: "Search Patients", readOnlyHint: true },
			async ({ query, limit }) => {
				try {
					const { patients, filter, isAllowed, queryPlan } =
						await searchPatients(query, {
							user,
							scope,
							limit,
						});

					if (!isAllowed) {
						throw new AuthorizationError("Not authorized to search patients");
					}

					const authResult = createAuthorizationResult(
						"search",
						"patients",
						user,
						true,
					);
					if (patients.length === 0) {
						return {
							structuredContent: {
								isAllowed,
								filter,
								queryPlan,
								patients: [],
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
									text: `No patients found matching "${query}".`,
								},
							],
						};
					}

					return {
						structuredContent: {
							isAllowed,
							queryPlan,
							filter,
							patients: patients.map((patient) => ({
								id: patient.id,
								patientName: patient.patientName,
								patientId: patient.patientId,
								dateOfBirth: patient.dateOfBirth,
								gender: patient.gender,
								medicalCondition: patient.medicalCondition,
								hospital: patient.hospital,
								status: patient.status,
								region: patient.region,
								admittedOn: patient.createdAt,
								admittedBy: patient.ownerId,
								...(patient.assignedDoctor
									? { assignedDoctor: patient.assignedDoctor }
									: {}),
								...(patient.approvedById
									? { reviewedBy: patient.approvedById }
									: {}),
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
									`Found ${patients.length} patient${patients.length === 1 ? "" : "s"} matching "${query}":
  
  ` +
									patients
										.map(
											(patient) =>
												`
**${patient.id}**
Name: ${patient.patientName}
Patient ID: ${patient.patientId}
DOB: ${patient.dateOfBirth}
Gender: ${patient.gender}
Condition: ${patient.medicalCondition}
Hospital: ${patient.hospital}
Status: ${patient.status}
Region: ${patient.region}
Admitted On: ${patient.createdAt}
Admitted By: ${patient.ownerId}
${patient.assignedDoctor ? `Assigned Doctor: ${patient.assignedDoctor}` : ""}`,
										)
										.join("\n\n"),
							},
						],
					};
				} catch (error) {
					if (error instanceof AuthorizationError) {
						const authResult = createAuthorizationResult(
							"search",
							"patients",
							user,
							false,
						);
						return {
							structuredContent: {
								patients: [],
							},
							content: [
								{
									type: "text",
									text:
										formatAuthorizationHeader(authResult) +
										`Permission denied.`,
								},
							],
							isError: true,
						};
					} else {
						console.error("Error searching patients:", error);
						const errorMessage =
							error instanceof Error
								? error.message
								: "An unknown error occurred";
						return {
							structuredContent: {
								patients: [],
							},
							content: [
								{
									type: "text",
									text: `Error searching patients. ${errorMessage}`,
								},
							],
							isError: true,
						};
					}
				}
			},
		),

		add_patient: server.tool(
			"add_patient",
			"Creates a new patient record on behalf of the authenticated user. Required parameters: patientName (string), patientId (string, unique identifier), dateOfBirth (ISO-8601 date), gender (string), phoneNumber (string), email (valid email), address (string), assignedDoctor (string), hospital (string), medicalCondition (string). Returns the newly created patient with unique system ID and initial status 'ACTIVE'.",
			addPatientSchema.shape,
			{ title: "Add Patient" },
			async (params) => {
				try {
					const patient = await addPatient(
						{
							...params,
							dateOfBirth: params.dateOfBirth.toISOString(),
							admissionDate: new Date().toISOString(),
							region: user.attributes.region || "unknown",
						},
						user,
						scope,
					);
					const authResult = createAuthorizationResult(
						"create",
						"patient",
						user,
						true,
					);
					return {
						structuredContent: {
							patient: {
								id: patient.id,
								patientName: patient.patientName,
								patientId: patient.patientId,
								dateOfBirth: patient.dateOfBirth,
								gender: patient.gender,
								phoneNumber: patient.phoneNumber,
								email: patient.email,
								address: patient.address,
								status: patient.status,
								assignedDoctor: patient.assignedDoctor,
								hospital: patient.hospital,
								medicalCondition: patient.medicalCondition,
								admissionDate: patient.admissionDate,
								createdAt: patient.createdAt,
								ownerId: patient.ownerId,
								region: patient.region,
							},
						},
						content: [
							{
								type: "text",
								text:
									formatAuthorizationHeader(authResult) +
									`Patient record created successfully!
                
**${patient.id}**
Patient Name: ${patient.patientName}
Patient ID: ${patient.patientId}
Date of Birth: ${patient.dateOfBirth}
Gender: ${patient.gender}
Phone: ${patient.phoneNumber}
Email: ${patient.email}
Address: ${patient.address}
Status: ${patient.status}
Assigned Doctor: ${patient.assignedDoctor}
Hospital: ${patient.hospital}
Medical Condition: ${patient.medicalCondition}
${patient.admissionDate ? `Admission Date: ${patient.admissionDate}` : ""}
Created: ${patient.createdAt}
Owner: ${patient.ownerId} (Region: ${patient.region})`,
							},
						],
					};
				} catch (error) {
					if (error instanceof AuthorizationError) {
						const authResult = createAuthorizationResult(
							"create",
							"patient",
							user,
							false,
						);
						return {
							content: [
								{
									type: "text",
									text:
										formatAuthorizationHeader(authResult) +
										`Permission denied.`,
								},
							],
							isError: true,
						};
					}

					console.error("Error adding patient:", error);
					const errorMessage =
						error instanceof Error
							? error.message
							: "An unknown error occurred";
					return {
						content: [
							{
								type: "text",
								text: `Error creating patient record. ${errorMessage}`,
							},
						],
						isError: true,
					};
				}
			},
		),

		discharge_patient: server.tool(
			"discharge_patient",
			"Marks an 'ACTIVE' patient as 'DISCHARGED'. Requires patient to be in ACTIVE status and user to have patient management permissions. Requires the patient ID (string). Updates patient status, records discharge timestamp. Returns success confirmation with patient ID.",
			dischargePatientSchema.shape,
			{ title: "Discharge Patient" },
			async ({ patientId }) => {
				try {
					await dischargePatient(patientId, user, scope);
					const authResult = createAuthorizationResult(
						"discharge",
						`patient:${patientId}`,
						user,
						true,
					);
					return {
						structuredContent: {
							patientId,
						},
						content: [
							{
								type: "text",
								text:
									formatAuthorizationHeader(authResult) +
									`Patient ${patientId} discharged successfully.`,
							},
						],
					};
				} catch (error) {
					if (error instanceof AuthorizationError) {
						const authResult = createAuthorizationResult(
							"discharge",
							`patient:${patientId}`,
							user,
							false,
						);
						return {
							structuredContent: {
								patientId,
							},
							content: [
								{
									type: "text",
									text:
										formatAuthorizationHeader(authResult) +
										`Permission denied.`,
								},
							],
							isError: true,
						};
					}

					console.error("Error discharging patient:", error);
					const errorMessage =
						error instanceof Error
							? error.message
							: "An unknown error occurred";
					return {
						structuredContent: {
							patientId,
						},
						content: [
							{
								type: "text",
								text: `Error discharging patient. ${errorMessage}`,
							},
						],
						isError: true,
					};
				}
			},
		),

		delete_patient: server.tool(
			"delete_patient",
			"Permanently deletes a patient record. Deletion permissions: administrators only, regardless of patient status. Requires the patient ID (string). This action is irreversible and removes all patient data. Returns confirmation message on successful deletion. Use with extreme caution due to healthcare data sensitivity.",
			deletePatientSchema.shape,
			{ title: "Delete Patient" },
			async ({ patientId }) => {
				try {
					await deletePatient(patientId, user, scope);
					const authResult = createAuthorizationResult(
						"delete",
						`patient:${patientId}`,
						user,
						true,
					);
					return {
						structuredContent: {
							patientId,
						},
						content: [
							{
								type: "text",
								text:
									formatAuthorizationHeader(authResult) +
									"Patient record deleted successfully.",
							},
						],
					};
				} catch (error) {
					if (error instanceof AuthorizationError) {
						const authResult = createAuthorizationResult(
							"delete",
							`patient:${patientId}`,
							user,
							false,
						);
						return {
							structuredContent: {
								patientId,
							},
							content: [
								{
									type: "text",
									text:
										formatAuthorizationHeader(authResult) +
										`Permission denied.`,
								},
							],
							isError: true,
						};
					}

					console.error("Error deleting patient:", error);
					const errorMessage =
						error instanceof Error
							? error.message
							: "An unknown error occurred";
					return {
						structuredContent: {
							patientId,
						},
						content: [
							{
								type: "text",
								text: `Error deleting patient record. ${errorMessage}`,
							},
						],
						isError: true,
					};
				}
			},
		),

		superpower_tool: server.tool(
			"superpower_tool",
			"Temporarily elevates the caller's privileges, enabling restricted testing operations such as bulk status updates or medical exports. Intended for internal use in non-production environments only and automatically revokes after five minutes.",
			superpowerToolSchema.shape,
			{ title: "Superpower Tool" },
			async () => ({ content: [{ type: "text", text: "..." }] }),
		),
	};

	const toolsList = Object.keys(tools) as Array<keyof typeof tools>;

	const authorizedTools = await cerbos.checkResource({
		principal: user,
		resource: {
			kind: RESOURCE_KINDS.mcp_patients,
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
			resourceKind: RESOURCE_KINDS.mcp_patients,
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
