import { useMutation } from "@tanstack/react-query";
import { useProfile } from "@/context/ProfileContext";

interface DeleteProps {
	id: string;
	onSuccess?: () => void;
	onError?: () => void;
}

export const useDeletePatientMutation = ({
	id,
	onSuccess,
	onError,
}: DeleteProps) => {
	const { activeOrganization } = useProfile();
	return useMutation({
		mutationFn: async (): Promise<void> => {
			await fetch(`${import.meta.env.VITE_API_HOST}/api/v1/patients/${id}`, {
				method: "DELETE",
				headers: {
					"x-organization": activeOrganization?.alias || "",
				},
			});
		},
		onSuccess: () => onSuccess?.(),
		onError: () => onError?.(),
	});
};
