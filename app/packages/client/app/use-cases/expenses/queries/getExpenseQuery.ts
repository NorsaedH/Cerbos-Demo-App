import type { IExpenseResponse } from "@cerbos-hub-demo/shared";
import { ExpenseResponseSchema } from "@cerbos-hub-demo/shared";
import { useQuery } from "@tanstack/react-query";
import { useProfile } from "@/context/ProfileContext";

export const useGetExpenseQuery = ({ id }: { id: string }) => {
	const { activeOrganization, principal } = useProfile();
	const organizationKey = activeOrganization?.alias ?? "__no-org__";

	return useQuery({
		queryKey: [principal.id, "expenses", organizationKey, id],
		queryFn: async (): Promise<IExpenseResponse> => {
			const json = await fetch(
				`${import.meta.env.VITE_API_HOST}/api/v1/expenses/${id}`,
				{
					headers: {
						"x-organization": activeOrganization?.alias || "",
					},
				},
			).then((res) => res.json());

			return ExpenseResponseSchema.parse(json);
		},
	});
};
