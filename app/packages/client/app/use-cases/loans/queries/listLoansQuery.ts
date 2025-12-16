import type { ILoan } from "@cerbos-hub-demo/shared";
import { LoanSchema } from "@cerbos-hub-demo/shared";
import { useQuery } from "@tanstack/react-query";
import { useProfile } from "@/context/ProfileContext";

export const useListLoansQuery = () => {
	const { principal, activeOrganization } = useProfile();
	const organizationKey = activeOrganization?.alias ?? "__no-org__";

	return useQuery({
		queryKey: [principal.id, "loans", organizationKey],
		queryFn: async (): Promise<ILoan[]> => {
			const json = await fetch(
				`${import.meta.env.VITE_API_HOST}/api/v1/loans`,
				{
					headers: {
						"x-organization": activeOrganization?.alias || "",
					},
				},
			).then((res) => res.json());
			return LoanSchema.array().parse(json);
		},
	});
};
