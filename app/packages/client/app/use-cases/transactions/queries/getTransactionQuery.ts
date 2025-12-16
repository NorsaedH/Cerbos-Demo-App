import type { ITransactionResponse } from "@cerbos-hub-demo/shared";
import { TransactionResponseSchema } from "@cerbos-hub-demo/shared";
import { useQuery } from "@tanstack/react-query";
import { useProfile } from "@/context/ProfileContext";

export const useGetTransactionQuery = ({ id }: { id: string }) => {
	const { activeOrganization, principal } = useProfile();
	const organizationKey = activeOrganization?.alias ?? "__no-org__";

	return useQuery({
		queryKey: [principal.id, "transactions", organizationKey, id],
		queryFn: async (): Promise<ITransactionResponse> => {
			const json = await fetch(
				`${import.meta.env.VITE_API_HOST}/api/v1/transactions/${id}`,
				{
					headers: {
						"x-organization": activeOrganization?.alias || "",
					},
				},
			).then((res) => res.json());

			return TransactionResponseSchema.parse(json);
		},
	});
};
