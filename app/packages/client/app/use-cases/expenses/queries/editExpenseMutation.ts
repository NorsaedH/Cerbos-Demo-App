import type { ExpenseUpdateRequest, IExpense } from "@cerbos-hub-demo/shared";
import { ExpenseSchema } from "@cerbos-hub-demo/shared";
import { useMutation } from "@tanstack/react-query";
import { queryClient } from "@/config";
import { useProfile } from "@/context/ProfileContext";

interface EditProps {
	id: string;
	onSuccess?: (expense: IExpense) => void;
	onError?: () => void;
}

export const useEditExpenseMutation = ({
	id,
	onError,
	onSuccess,
}: EditProps) => {
	const { activeOrganization, principal } = useProfile();
	const organizationKey = activeOrganization?.alias ?? "__no-org__";
	return useMutation({
		mutationFn: async (data: ExpenseUpdateRequest): Promise<IExpense> => {
			const res = await fetch(
				`${import.meta.env.VITE_API_HOST}/api/v1/expenses/${id}`,
				{
					method: "PATCH",
					headers: {
						"x-organization": activeOrganization?.alias || "",
						"Content-Type": "application/json",
					},
					body: JSON.stringify(data),
				},
			);
			const json = await res.json();
			return ExpenseSchema.parse(json);
		},
		onSuccess: (expense) => {
			queryClient.invalidateQueries({
				queryKey: [principal.id, "expenses", organizationKey],
			});
			onSuccess?.(expense);
		},
		onError: () => onError?.(),
	});
};
