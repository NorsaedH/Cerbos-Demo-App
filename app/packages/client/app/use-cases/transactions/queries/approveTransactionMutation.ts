import type { ITransaction } from "@cerbos-hub-demo/shared";
import { TransactionSchema } from "@cerbos-hub-demo/shared";
import { useMutation } from "@tanstack/react-query";
import { useProfile } from "@/context/ProfileContext";

interface ApproveProps {
	id: string;
	onSuccess?: () => void;
	onError?: () => void;
}

interface ApproveTransactionParams {
	action: "approve" | "reject";
}

export const useApproveTransactionMutation = ({
	id,
	onSuccess,
	onError,
}: ApproveProps) => {
	const { activeOrganization } = useProfile();
	return useMutation({
		mutationFn: async (
			data: ApproveTransactionParams,
		): Promise<ITransaction> => {
			const res = await fetch(
				`${import.meta.env.VITE_API_HOST}/api/v1/transactions/${id}/${
					data.action
				}`,
				{
					method: "POST",
					headers: {
						"x-organization": activeOrganization?.alias || "",
						"Content-Type": "application/json",
					},
				},
			);

			const json = await res.json();
			return TransactionSchema.parse(json);
		},

		onSuccess: () => onSuccess?.(),
		onError: () => onError?.(),
	});
};
