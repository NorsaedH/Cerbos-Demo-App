import type {
	ITransaction,
	TransactionCreateRequest,
} from "@cerbos-hub-demo/shared";
import { TransactionSchema } from "@cerbos-hub-demo/shared";
import { useMutation } from "@tanstack/react-query";
import { useProfile } from "@/context/ProfileContext";

interface CreateProps {
	onSuccess?: (_: ITransaction) => void;
	onError?: () => void;
}

export const useCreateTransactionMutation = ({
	onError,
	onSuccess,
}: CreateProps) => {
	const { activeOrganization } = useProfile();
	return useMutation({
		mutationFn: async (
			data: TransactionCreateRequest,
		): Promise<ITransaction> => {
			const res = await fetch(
				`${import.meta.env.VITE_API_HOST}/api/v1/transactions`,
				{
					method: "POST",
					headers: {
						"x-organization": activeOrganization?.alias || "",
						"Content-Type": "application/json",
					},
					body: JSON.stringify(data),
				},
			);

			const json = await res.json();
			return TransactionSchema.parse(json);
		},

		onSuccess: (data) => {
			onSuccess?.(data);
		},
		onError: () => onError?.(),
	});
};
