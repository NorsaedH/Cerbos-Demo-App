import type { IExpense } from "@cerbos-hub-demo/shared";
import { ExpenseSchema } from "@cerbos-hub-demo/shared";
import { useMutation } from "@tanstack/react-query";
import { useProfile } from "@/context/ProfileContext";

interface DeleteProps {
	id: string;
	onSuccess?: () => void;
	onError?: () => void;
}

export const useDeleteExpenseMutation = ({
	id,
	onSuccess,
	onError,
}: DeleteProps) => {
	const { activeOrganization } = useProfile();
	return useMutation({
		mutationFn: async (): Promise<IExpense> => {
			const res = await fetch(
				`${import.meta.env.VITE_API_HOST}/api/v1/expenses/${id}`,
				{
					method: "DELETE",
					headers: {
						"x-organization": activeOrganization?.alias || "",
						"Content-Type": "application/json",
					},
				},
			);

			const json = await res.json();
			return ExpenseSchema.parse(json);
		},
		onSuccess: () => onSuccess?.(),
		onError: () => onError?.(),
	});
};
