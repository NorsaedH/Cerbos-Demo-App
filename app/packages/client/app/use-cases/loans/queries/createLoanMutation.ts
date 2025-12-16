import type { ILoan, LoanCreateRequest } from "@cerbos-hub-demo/shared";
import { LoanSchema } from "@cerbos-hub-demo/shared";
import { useMutation } from "@tanstack/react-query";
import { useProfile } from "@/context/ProfileContext";

interface CreateProps {
	onSuccess?: (_: ILoan) => void;
	onError?: () => void;
}

export const useCreateLoanMutation = ({ onError, onSuccess }: CreateProps) => {
	const { activeOrganization } = useProfile();
	return useMutation({
		mutationFn: async (data: LoanCreateRequest): Promise<ILoan> => {
			const res = await fetch(`${import.meta.env.VITE_API_HOST}/api/v1/loans`, {
				method: "POST",
				headers: {
					"x-organization": activeOrganization?.alias || "",
					"Content-Type": "application/json",
				},
				body: JSON.stringify(data),
			});

			const json = await res.json();
			return LoanSchema.parse(json);
		},

		onSuccess: (data) => {
			onSuccess?.(data);
		},
		onError: () => onError?.(),
	});
};
