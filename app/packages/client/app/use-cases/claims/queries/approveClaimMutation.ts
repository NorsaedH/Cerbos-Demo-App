import type { IClaim } from "@cerbos-hub-demo/shared";
import { ClaimSchema } from "@cerbos-hub-demo/shared";
import { useMutation } from "@tanstack/react-query";
import { useProfile } from "@/context/ProfileContext";

interface ApproveProps {
	id: string;
	onSuccess?: () => void;
	onError?: () => void;
}

interface ApproveClaimParams {
	action: "approve" | "reject";
}

export const useApproveClaimMutation = ({
	id,
	onSuccess,
	onError,
}: ApproveProps) => {
	const { activeOrganization } = useProfile();
	return useMutation({
		mutationFn: async (data: ApproveClaimParams): Promise<IClaim> => {
			const res = await fetch(
				`${import.meta.env.VITE_API_HOST}/api/v1/claims/${id}/${data.action}`,
				{
					method: "POST",
					headers: {
						"x-organization": activeOrganization?.alias || "",
						"Content-Type": "application/json",
					},
				},
			);

			const json = await res.json();
			return ClaimSchema.parse(json);
		},

		onSuccess: () => onSuccess?.(),
		onError: () => onError?.(),
	});
};
