import type { IPatient } from "@cerbos-hub-demo/shared";
import { PatientSchema } from "@cerbos-hub-demo/shared";
import type { Request } from "express";
import { serverChecks } from "../../audit-log";
import { AuthorizationError, cerbos, RESOURCE_KINDS } from "../../cerbos";
import { prisma, resetVectorStore } from "../../db";
import { mapPatient } from "../../mappers";
import { tracer } from "../../tracing";

export async function deletePatient(
	id: string,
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
		actions: ["delete"],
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
		actions: ["delete"],
	});
	span.end();

	serverChecks.push({
		ts: new Date(),
		location: "server",
		principalId: user.id,
		resourceKind: RESOURCE_KINDS.patient,
		scope: scope,
		resourceId: patient.id,
		action: "delete",
		allowed: decision.isAllowed("delete") || false,
	});

	if (!decision.isAllowed("delete")) {
		throw new AuthorizationError("Permission denied");
	}

	const deletedPatient = await prisma.patient.delete({
		where: { id },
		include: {
			owner: true,
			approvedBy: true,
		},
	});

	await resetVectorStore();

	return PatientSchema.parse(mapPatient(deletedPatient));
}
