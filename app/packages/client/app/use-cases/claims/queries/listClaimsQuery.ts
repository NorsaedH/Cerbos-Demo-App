import type { IClaim } from "@cerbos-hub-demo/shared";
import { ClaimSchema } from "@cerbos-hub-demo/shared";
import { useQuery } from "@tanstack/react-query";
import { useProfile } from "@/context/ProfileContext";

export const useListClaimsQuery = () => {
	const { principal, activeOrganization } = useProfile();
	const organizationKey = activeOrganization?.alias ?? "__no-org__";

	return useQuery({
		queryKey: [principal.id, "claims", organizationKey],
		queryFn: async (): Promise<IClaim[]> => {
			const json = await fetch(
				`${import.meta.env.VITE_API_HOST}/api/v1/claims`,
				{
					headers: {
						"x-organization": activeOrganization?.alias || "",
					},
				},
			).then((res) => res.json());
			return ClaimSchema.array().parse(json);
		},
	});
};
