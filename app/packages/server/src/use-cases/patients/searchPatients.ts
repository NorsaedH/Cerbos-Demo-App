import type { IPatient } from "@cerbos-hub-demo/shared";
import type { Where } from "chromadb";
import type { Request } from "express";
import { getResourceAccessFilter, type PlanResourcesResult } from "../../ai";
import { queryChroma } from "../../ai/vector-store";
import { prisma } from "../../db";
import type { Patient, User } from "../../generated/prisma/client";
import logger from "../../logger";
import { mapPatient } from "../../mappers";

type PatientWithRelations = Patient & {
	owner: User;
	approvedBy: User | null;
};

export async function searchPatients(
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
	patients: IPatient[];
	queryPlan?: PlanResourcesResult;
}> {
	logger.info(`Searching patients with query: "${query}" for user ${user.id}`);

	// Get the authorization filter before querying the vector store
	const { where, isAllowed, queryPlan } = await getResourceAccessFilter(
		user,
		scope,
		"patients",
	);

	if (!isAllowed) {
		logger.info("User not authorized to view any patients");
		return {
			isAllowed,
			queryPlan,
			filter: where,
			patients: [],
		};
	}

	// Use RAG to find relevant patient IDs with authorization filtering applied at the vector store level
	const searchResults = await queryChroma(query, limit, where, "patients");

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
			patients: [],
		};
	}

	const patientIds = searchResults.ids[0];
	logger.info(`Found ${patientIds.length} authorized matches in vector DB`);

	// Fetch the actual patient records - no need for additional authorization filtering
	// since the vector store query already applied the authorization filter
	const patients = await prisma.patient.findMany({
		where: {
			id: {
				in: patientIds,
			},
		},
		include: {
			owner: true,
			approvedBy: true,
		},
	});

	// Sort results by relevance (same order as vector search results)
	const sortedPatients = patientIds
		.map((id) => patients.find((p) => p.id === id))
		.filter(
			(patient): patient is PatientWithRelations => patient !== undefined,
		);

	logger.info(`Returning ${sortedPatients.length} patients`);

	return {
		isAllowed,
		queryPlan,
		filter: where,
		patients: sortedPatients.map(mapPatient),
	};
}
