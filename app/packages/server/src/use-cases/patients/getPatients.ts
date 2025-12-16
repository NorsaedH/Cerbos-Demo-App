import { PlanKind, queryPlanToPrisma } from "@cerbos/orm-prisma";
import type { IPatient } from "@cerbos-hub-demo/shared";
import { PatientSchema } from "@cerbos-hub-demo/shared";
import type { Request } from "express";
import { serverChecks } from "../../audit-log";
import { cerbos, RESOURCE_KINDS } from "../../cerbos";
import { prisma } from "../../db";
import { mapPatient } from "../../mappers";
import { tracer } from "../../tracing";

export async function getPatients({
	user,
	scope,
	status,
}: {
	scope: string;
	user: Request["user"];
	status?: "ACTIVE" | "DISCHARGED";
}): Promise<IPatient[]> {
	const span = tracer.startSpan("planResources");
	span.setAttributes({
		principalId: user.id,
		principalRoles: user.roles,
		resourceKind: RESOURCE_KINDS.patient,
		action: "view",
		scope: scope,
	});

	const queryPlan = await cerbos.planResources({
		principal: user,
		resource: { kind: RESOURCE_KINDS.patient, scope: scope },
		action: "view",
	});
	span.end();

	serverChecks.push({
		ts: new Date(),
		location: "server",
		principalId: user.id,
		resourceKind: RESOURCE_KINDS.patient,
		scope: scope,
		resourceId: "*",
		action: "view",
		allowed: queryPlan.kind !== PlanKind.ALWAYS_DENIED,
	});

	const filters = queryPlanToPrisma({
		queryPlan: queryPlan,
		mapper: {
			"request.resource.attr.ownerId": {
				field: "ownerId",
			},
			"request.resource.attr.hospital": {
				field: "hospital",
			},
			"request.resource.attr.region": {
				field: "region",
			},
			"request.resource.attr.status": {
				field: "status",
			},
			"request.resource.attr.assignedDoctor": {
				field: "assignedDoctor",
			},
		},
	});

	if (filters.kind === PlanKind.ALWAYS_ALLOWED) {
		const patients = await prisma.patient.findMany({
			where: {
				...(status ? { status } : {}),
			},
			include: {
				owner: true,
				approvedBy: true,
			},
			orderBy: {
				createdAt: "asc",
			},
		});

		return PatientSchema.array().parse(patients.map(mapPatient));
	} else if (filters.kind === PlanKind.ALWAYS_DENIED) {
		return [];
	} else if (filters.kind === PlanKind.CONDITIONAL) {
		const patients = await prisma.patient.findMany({
			where: {
				...filters.filters,
				...(status ? { status } : {}),
			},
			include: {
				owner: true,
				approvedBy: true,
			},
			orderBy: {
				createdAt: "asc",
			},
		});
		return PatientSchema.array().parse(patients.map(mapPatient));
	} else {
		return [];
	}
}
