import type { IPatient } from "@cerbos-hub-demo/shared";
import { PatientSchema } from "@cerbos-hub-demo/shared";
import { useMutation } from "@tanstack/react-query";
import { useProfile } from "@/context/ProfileContext";

interface ApproveProps {
	id: string;
	onSuccess?: () => void;
	onError?: () => void;
}

interface ApprovePatientParams {
	action: "approve" | "reject";
}

export const useApprovePatientMutation = ({
	id,
	onSuccess,
	onError,
}: ApproveProps) => {
	const { activeOrganization } = useProfile();
	return useMutation({
		mutationFn: async (data: ApprovePatientParams): Promise<IPatient> => {
			const res = await fetch(
				`${import.meta.env.VITE_API_HOST}/api/v1/patients/${id}/${data.action}`,
				{
					method: "POST",
					headers: {
						"x-organization": activeOrganization?.alias || "",
						"Content-Type": "application/json",
					},
				},
			);

			const json = await res.json();
			return PatientSchema.parse(json);
		},

		onSuccess: () => onSuccess?.(),
		onError: () => onError?.(),
	});
};
