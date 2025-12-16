import type { IClaimResponse } from "@cerbos-hub-demo/shared";
import { ClaimResponseSchema } from "@cerbos-hub-demo/shared";
import { useQuery } from "@tanstack/react-query";
import { useProfile } from "@/context/ProfileContext";

export const useGetClaimQuery = ({ id }: { id: string }) => {
	const { activeOrganization, principal } = useProfile();
	const organizationKey = activeOrganization?.alias ?? "__no-org__";

	return useQuery({
		queryKey: [principal.id, "claims", organizationKey, id],
		queryFn: async (): Promise<IClaimResponse> => {
			const json = await fetch(
				`${import.meta.env.VITE_API_HOST}/api/v1/claims/${id}`,
				{
					headers: {
						"x-organization": activeOrganization?.alias || "",
					},
				},
			).then((res) => res.json());

			return ClaimResponseSchema.parse(json);
		},
	});
};
