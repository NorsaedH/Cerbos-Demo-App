import type { IExpense } from "@cerbos-hub-demo/shared";
import { ExpenseSchema } from "@cerbos-hub-demo/shared";
import { useQuery } from "@tanstack/react-query";
import { useProfile } from "@/context/ProfileContext";

export const useListExpensesQuery = () => {
	const { principal, activeOrganization } = useProfile();
	const organizationKey = activeOrganization?.alias ?? "__no-org__";
	return useQuery({
		queryKey: [principal.id, "expenses", organizationKey],
		queryFn: async (): Promise<IExpense[]> => {
			const json = await fetch(
				`${import.meta.env.VITE_API_HOST}/api/v1/expenses`,
				{
					headers: {
						"x-organization": activeOrganization?.alias || "",
					},
				},
			).then((res) => res.json());
			return ExpenseSchema.array().parse(json);
		},
	});
};
