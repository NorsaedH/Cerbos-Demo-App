import type { IPatient, PatientUpdateRequest } from "@cerbos-hub-demo/shared";
import { PatientSchema } from "@cerbos-hub-demo/shared";
import { useMutation } from "@tanstack/react-query";
import { useProfile } from "@/context/ProfileContext";

interface EditProps {
	id: string;
	onSuccess?: (_: IPatient) => void;
	onError?: () => void;
}

export const useEditPatientMutation = ({
	id,
	onError,
	onSuccess,
}: EditProps) => {
	const { activeOrganization } = useProfile();
	return useMutation({
		mutationFn: async (data: PatientUpdateRequest): Promise<IPatient> => {
			const res = await fetch(
				`${import.meta.env.VITE_API_HOST}/api/v1/patients/${id}`,
				{
					method: "PATCH",
					headers: {
						"x-organization": activeOrganization?.alias || "",
						"Content-Type": "application/json",
					},
					body: JSON.stringify(data),
				},
			);

			const json = await res.json();
			return PatientSchema.parse(json);
		},

		onSuccess: (data) => {
			onSuccess?.(data);
		},
		onError: () => onError?.(),
	});
};
