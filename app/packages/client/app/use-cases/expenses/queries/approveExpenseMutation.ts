import type { IExpense } from "@cerbos-hub-demo/shared";
import { ExpenseSchema } from "@cerbos-hub-demo/shared";
import { useMutation } from "@tanstack/react-query";
import { useProfile } from "@/context/ProfileContext";

interface EditProps {
	id: string;
	onSuccess?: () => void;
	onError?: () => void;
}

interface ApproveParams {
	action: "approve" | "reject";
}

export const useApproveExpenseMutation = ({
	id,
	onError,
	onSuccess,
}: EditProps) => {
	const { activeOrganization } = useProfile();

	return useMutation({
		mutationFn: async (data: ApproveParams): Promise<IExpense> => {
			const res = await fetch(
				`${import.meta.env.VITE_API_HOST}/api/v1/expenses/${id}/${data.action}`,
				{
					headers: {
						"x-organization": activeOrganization?.alias || "",
					},
					method: "POST",
					body: JSON.stringify(data),
				},
			);
			const json = await res.json();
			return ExpenseSchema.parse(json);
		},
		onSuccess: () => onSuccess?.(),
		onError: () => onError?.(),
	});
};
