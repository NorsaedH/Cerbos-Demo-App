import type { ClaimUpdateRequest, IClaim } from "@cerbos-hub-demo/shared";
import { ClaimSchema } from "@cerbos-hub-demo/shared";
import { useMutation } from "@tanstack/react-query";
import { useProfile } from "@/context/ProfileContext";

interface EditProps {
	id: string;
	onSuccess?: (_: IClaim) => void;
	onError?: () => void;
}

export const useEditClaimMutation = ({ id, onError, onSuccess }: EditProps) => {
	const { activeOrganization } = useProfile();
	return useMutation({
		mutationFn: async (data: ClaimUpdateRequest): Promise<IClaim> => {
			const res = await fetch(
				`${import.meta.env.VITE_API_HOST}/api/v1/claims/${id}`,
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
			return ClaimSchema.parse(json);
		},

		onSuccess: (data) => {
			onSuccess?.(data);
		},
		onError: () => onError?.(),
	});
};
