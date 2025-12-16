import type { IPatient } from "@cerbos-hub-demo/shared";
import { PatientSchema } from "@cerbos-hub-demo/shared";
import { useQuery } from "@tanstack/react-query";
import { useProfile } from "@/context/ProfileContext";

export const useListPatientsQuery = () => {
	const { principal, activeOrganization } = useProfile();
	const organizationKey = activeOrganization?.alias ?? "__no-org__";

	return useQuery({
		queryKey: [principal.id, "patients", organizationKey],
		queryFn: async (): Promise<IPatient[]> => {
			const json = await fetch(
				`${import.meta.env.VITE_API_HOST}/api/v1/patients`,
				{
					headers: {
						"x-organization": activeOrganization?.alias || "",
					},
				},
			).then((res) => res.json());
			return PatientSchema.array().parse(json);
		},
	});
};
