import type { ILoanResponse } from "@cerbos-hub-demo/shared";
import { LoanResponseSchema } from "@cerbos-hub-demo/shared";
import { useQuery } from "@tanstack/react-query";
import { useProfile } from "@/context/ProfileContext";

export const useGetLoanQuery = ({ id }: { id: string }) => {
	const { activeOrganization, principal } = useProfile();
	const organizationKey = activeOrganization?.alias ?? "__no-org__";

	return useQuery({
		queryKey: [principal.id, "loans", organizationKey, id],
		queryFn: async (): Promise<ILoanResponse> => {
			const json = await fetch(
				`${import.meta.env.VITE_API_HOST}/api/v1/loans/${id}`,
				{
					headers: {
						"x-organization": activeOrganization?.alias || "",
					},
				},
			).then((res) => res.json());

			return LoanResponseSchema.parse(json);
		},
	});
};
