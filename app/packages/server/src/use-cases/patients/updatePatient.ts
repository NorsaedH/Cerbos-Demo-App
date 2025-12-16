import type { IPatient, PatientUpdateRequest } from "@cerbos-hub-demo/shared";
import { PatientSchema } from "@cerbos-hub-demo/shared";
import type { Request } from "express";
import { serverChecks } from "../../audit-log";
import { AuthorizationError, cerbos, RESOURCE_KINDS } from "../../cerbos";
import { prisma, resetVectorStore } from "../../db";
import type { Prisma } from "../../generated/prisma/client";
import { mapPatient } from "../../mappers";
import { tracer } from "../../tracing";

export async function updatePatient(
	id: string,
	data: PatientUpdateRequest,
	user: Request["user"],
	scope: string,
): Promise<IPatient> {
	const patient = await prisma.patient.findUnique({
		where: { id },
		include: {
			owner: true,
			approvedBy: true,
		},
	});

	if (!patient) {
		throw new Error("Patient not found");
	}

	const span = tracer.startSpan("checkResource");
	span.setAttributes({
		principalId: user.id,
		principalRoles: user.roles,
		resourceKind: RESOURCE_KINDS.patient,
		resourceId: patient.id,
		actions: ["update"],
		scope: scope,
	});

	const decision = await cerbos.checkResource({
		principal: user,
		resource: {
			kind: RESOURCE_KINDS.patient,
			id: patient.id,
			scope: scope,
			attributes: {
				ownerId: patient.ownerId,
				patientName: patient.patientName,
				patientId: patient.patientId,
				assignedDoctor: patient.assignedDoctor,
				hospital: patient.hospital,
				status: patient.status,
				region: patient.region,
			},
		},
		actions: ["update"],
	});
	span.end();

	serverChecks.push({
		ts: new Date(),
		location: "server",
		principalId: user.id,
		resourceKind: RESOURCE_KINDS.patient,
		scope: scope,
		resourceId: patient.id,
		action: "update",
		allowed: decision.isAllowed("update") || false,
	});

	if (!decision.isAllowed("update")) {
		throw new AuthorizationError("Permission denied");
	}

	const updateData: Prisma.PatientUpdateInput = {};
	if (data.patientName !== undefined) updateData.patientName = data.patientName;
	if (data.patientId !== undefined) updateData.patientId = data.patientId;
	if (data.gender !== undefined) updateData.gender = data.gender;
	if (data.phoneNumber !== undefined) updateData.phoneNumber = data.phoneNumber;
	if (data.email !== undefined) updateData.email = data.email;
	if (data.address !== undefined) updateData.address = data.address;
	if (data.assignedDoctor !== undefined)
		updateData.assignedDoctor = data.assignedDoctor;
	if (data.hospital !== undefined) updateData.hospital = data.hospital;
	if (data.medicalCondition !== undefined)
		updateData.medicalCondition = data.medicalCondition;
	if (data.region !== undefined) updateData.region = data.region;
	if (data.status !== undefined) updateData.status = data.status;
	if (data.dateOfBirth !== undefined)
		updateData.dateOfBirth = new Date(data.dateOfBirth);
	if (data.admissionDate !== undefined)
		updateData.admissionDate = new Date(data.admissionDate);

	const updatedPatient = await prisma.patient.update({
		where: { id },
		data: updateData,
		include: {
			owner: true,
			approvedBy: true,
		},
	});

	await resetVectorStore();

	return PatientSchema.parse(mapPatient(updatedPatient));
}
