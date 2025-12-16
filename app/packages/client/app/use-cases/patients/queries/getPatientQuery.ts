import type { IPatientResponse } from "@cerbos-hub-demo/shared";
import { PatientResponseSchema } from "@cerbos-hub-demo/shared";
import { useQuery } from "@tanstack/react-query";
import { useProfile } from "@/context/ProfileContext";

export const useGetPatientQuery = ({ id }: { id: string }) => {
	const { activeOrganization, principal } = useProfile();
	const organizationKey = activeOrganization?.alias ?? "__no-org__";

	return useQuery({
		queryKey: [principal.id, "patients", organizationKey, id],
		queryFn: async (): Promise<IPatientResponse> => {
			const json = await fetch(
				`${import.meta.env.VITE_API_HOST}/api/v1/patients/${id}`,
				{
					headers: {
						"x-organization": activeOrganization?.alias || "",
					},
				},
			).then((res) => res.json());

			return PatientResponseSchema.parse(json);
		},
	});
};
