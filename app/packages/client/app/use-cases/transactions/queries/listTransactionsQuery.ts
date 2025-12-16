import type { ITransaction } from "@cerbos-hub-demo/shared";
import { TransactionSchema } from "@cerbos-hub-demo/shared";
import { useQuery } from "@tanstack/react-query";
import { useProfile } from "@/context/ProfileContext";

export const useListTransactionsQuery = () => {
	const { principal, activeOrganization } = useProfile();
	const organizationKey = activeOrganization?.alias ?? "__no-org__";

	return useQuery({
		queryKey: [principal.id, "transactions", organizationKey],
		queryFn: async (): Promise<ITransaction[]> => {
			const json = await fetch(
				`${import.meta.env.VITE_API_HOST}/api/v1/transactions`,
				{
					headers: {
						"x-organization": activeOrganization?.alias || "",
					},
				},
			).then((res) => res.json());
			return TransactionSchema.array().parse(json);
		},
	});
};
