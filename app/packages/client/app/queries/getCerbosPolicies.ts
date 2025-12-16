import { useMutation, useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { queryClient } from "../config";
import { useProfile } from "../context/ProfileContext";

export type User = {
	id: string;
	username: string;
	email: string;
	roles: { id: string; name: string }[];
};

const RoleSchema = z.object({ id: z.string(), name: z.string() });
const UserSchema = z.object({
	id: z.string(),
	username: z.string(),
	email: z.string(),
	roles: z.array(RoleSchema),
});

export const useGetUsers = () => {
	const { activeOrganization } = useProfile();
	return useQuery({
		queryKey: ["cerbos", activeOrganization, "users"],
		enabled: !!activeOrganization,
		queryFn: async (): Promise<User[]> => {
			const json = await fetch(
				`${import.meta.env.VITE_API_HOST}/api/v1/cerbos/users?orgId=${
					activeOrganization?.id
				}`,
			).then((res) => res.json());
			return UserSchema.array().parse(json);
		},
	});
};

export type CerbosResourceActions = Record<string, string[]>;

export const useGetCerbosResourceActions = () => {
	return useQuery({
		queryKey: ["cerbos", "resource-actions"],
		queryFn: async (): Promise<CerbosResourceActions> => {
			const json = await fetch(
				`${import.meta.env.VITE_API_HOST}/api/v1/cerbos/get-resource-actions`,
			).then((res) => res.json());
			return z.record(z.array(z.string())).parse(json);
		},
	});
};

export interface CerbosRoleList {
	systemRoles: { id: string; name: string }[];
	customRoles: { id: string; name: string }[];
}

const CerbosRoleListSchema = z.object({
	systemRoles: z.array(RoleSchema),
	customRoles: z.array(RoleSchema),
});

export const useGetCerbosRoles = () => {
	const { activeOrganization } = useProfile();
	return useQuery({
		queryKey: ["cerbos", activeOrganization?.alias, "roles"],
		queryFn: async (): Promise<CerbosRoleList> => {
			const json = await fetch(
				`${import.meta.env.VITE_API_HOST}/api/v1/cerbos/list-roles`,
				{
					headers: {
						"x-organization": activeOrganization?.alias || "",
					},
				},
			).then((res) => res.json());
			return CerbosRoleListSchema.parse(json);
		},
	});
};

interface CreateRoleProps {
	onSuccess?: () => void;
	onError?: () => void;
}

export interface CreateRoleParams {
	role: string;
	parentRole: string;
	permissions: Record<
		string,
		Record<string, { allowed: boolean; condition?: string }>
	>;
}

export const useCreateRoleMutation = ({
	onError,
	onSuccess,
}: CreateRoleProps) => {
	const { activeOrganization } = useProfile();
	return useMutation({
		mutationFn: async (data: CreateRoleParams): Promise<void> => {
			const res = await fetch(
				`${import.meta.env.VITE_API_HOST}/api/v1/cerbos/create-role`,
				{
					method: "POST",
					headers: {
						"Content-Type": "application/json",
						"x-organization": activeOrganization?.alias || "",
					},
					body: JSON.stringify(data),
				},
			);

			return res.json();
		},
		onSuccess: () => {
			onSuccess?.();
			queryClient.refetchQueries({ queryKey: ["cerbos"] });
		},
		onError: () => onError?.(),
	});
};

export const useAssignRolesMutation = ({
	onError,
	onSuccess,
}: CreateRoleProps) => {
	return useMutation({
		mutationFn: async (data: {
			userId: string;
			roles: { id: string }[];
		}): Promise<void> => {
			const res = await fetch(
				`${import.meta.env.VITE_API_HOST}/api/v1/cerbos/assign-roles`,
				{
					method: "POST",
					headers: {
						"Content-Type": "application/json",
					},
					body: JSON.stringify(data),
				},
			);
			if (res.ok) {
				return res.json();
			} else {
				throw new Error("Failed to assign roles");
			}
		},
		onSuccess: () => {
			onSuccess?.();
			queryClient.refetchQueries({ queryKey: ["cerbos"] });
		},
		onError: () => onError?.(),
	});
};
