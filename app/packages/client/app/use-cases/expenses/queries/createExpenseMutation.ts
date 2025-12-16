import type { ExpenseCreateRequest, IExpense } from "@cerbos-hub-demo/shared";
import { ExpenseSchema } from "@cerbos-hub-demo/shared";
import { useMutation } from "@tanstack/react-query";
import { useProfile } from "@/context/ProfileContext";

interface CreateProps {
	onSuccess?: (_: IExpense) => void;
	onError?: () => void;
}

export const useCreateExpenseMutation = ({
	onError,
	onSuccess,
}: CreateProps) => {
	const { activeOrganization } = useProfile();
	return useMutation({
		mutationFn: async (data: ExpenseCreateRequest): Promise<IExpense> => {
			const res = await fetch(
				`${import.meta.env.VITE_API_HOST}/api/v1/expenses`,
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
			return ExpenseSchema.parse(json);
		},

		onSuccess: (data) => {
			onSuccess?.(data);
		},
		onError: () => onError?.(),
	});
};
