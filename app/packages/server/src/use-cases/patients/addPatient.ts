import type { IPatient, PatientCreateRequest } from "@cerbos-hub-demo/shared";
import { PatientSchema } from "@cerbos-hub-demo/shared";
import type { Request } from "express";
import { serverChecks } from "../../audit-log";
import { AuthorizationError, cerbos, RESOURCE_KINDS } from "../../cerbos";
import { prisma, resetVectorStore } from "../../db";
import { mapPatient } from "../../mappers";
import { tracer } from "../../tracing";

export async function addPatient(
	data: PatientCreateRequest,
	user: Request["user"],
	scope: string,
): Promise<IPatient> {
	const span = tracer.startSpan("checkResource");
	span.setAttributes({
		principalId: user.id,
		principalRoles: user.roles,
		resourceKind: RESOURCE_KINDS.patient,
		resourceId: "new",
		actions: ["create"],
		scope: scope,
	});

	const decision = await cerbos.checkResource({
		principal: user,
		resource: {
			kind: RESOURCE_KINDS.patient,
			id: "new",
			scope: scope,
			attributes: {
				ownerId: user.id,
				patientName: data.patientName,
				patientId: data.patientId,
				assignedDoctor: data.assignedDoctor,
				hospital: data.hospital,
				status: "ACTIVE",
			},
		},
		actions: ["create"],
	});
	span.end();

	serverChecks.push({
		ts: new Date(),
		location: "server",
		principalId: user.id,
		resourceKind: RESOURCE_KINDS.patient,
		scope: scope,
		resourceId: "new",
		action: "create",
		allowed: decision.isAllowed("create") || false,
	});

	if (!decision.isAllowed("create")) {
		throw new AuthorizationError("Permission denied");
	}

	const patient = await prisma.patient.create({
		data: {
			patientName: data.patientName,
			patientId: data.patientId,
			dateOfBirth: new Date(data.dateOfBirth),
			gender: data.gender,
			phoneNumber: data.phoneNumber,
			email: data.email,
			address: data.address,
			assignedDoctor: data.assignedDoctor,
			hospital: data.hospital,
			medicalCondition: data.medicalCondition,
			admissionDate: data.admissionDate
				? new Date(data.admissionDate)
				: new Date(),
			status: "ACTIVE",
			region: user.attributes.region || "unknown",
			ownerId: user.id,
			scope: scope,
		},
		include: {
			owner: true,
			approvedBy: true,
		},
	});

	await resetVectorStore();

	return PatientSchema.parse(mapPatient(patient));
}
