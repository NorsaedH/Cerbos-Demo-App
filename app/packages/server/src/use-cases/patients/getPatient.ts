import type { IPatientResponse } from "@cerbos-hub-demo/shared";
import { PatientResponseSchema } from "@cerbos-hub-demo/shared";
import type { Request } from "express";
import { serverChecks } from "../../audit-log";
import { AuthorizationError, cerbos, RESOURCE_KINDS } from "../../cerbos";
import { prisma } from "../../db";
import { mapPatient } from "../../mappers";
import { tracer } from "../../tracing";

export async function getPatient(
	id: string,
	user: Request["user"],
	scope: string,
): Promise<IPatientResponse> {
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
		actions: ["view"],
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
		actions: ["view", "view:approver", "update", "delete", "approve"],
	});
	span.end();

	serverChecks.push({
		ts: new Date(),
		location: "server",
		principalId: user.id,
		resourceKind: RESOURCE_KINDS.patient,
		scope: scope,
		resourceId: patient.id,
		action: "view",
		allowed: decision.isAllowed("view") || false,
	});

	if (decision.isAllowed("view")) {
		const permissions = {
			canViewApprover: !!decision.isAllowed("view:approver"),
			canView: !!decision.isAllowed("view"),
			canEdit: !!decision.isAllowed("update"),
			canDelete: !!decision.isAllowed("delete"),
			canApprove: !!decision.isAllowed("approve"),
		};

		if (!decision.isAllowed("view:approver")) {
			return PatientResponseSchema.parse({
				patient: mapPatient({ ...patient, approvedBy: null }),
				permissions,
			});
		}

		return PatientResponseSchema.parse({
			patient: mapPatient(patient),
			permissions,
		});
	}

	throw new AuthorizationError("Permission denied");
}
