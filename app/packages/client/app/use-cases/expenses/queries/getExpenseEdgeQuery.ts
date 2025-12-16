import type { Value } from "@cerbos/core";
import type { IExpenseResponse } from "@cerbos-hub-demo/shared";
import { ExpenseResponseSchema } from "@cerbos-hub-demo/shared";
import { useQuery } from "@tanstack/react-query";
import { useOrganization } from "@/context/OrganizationContext";
import { useProfile } from "@/context/ProfileContext";
import { useStats } from "@/context/StatsContext";
import { cerbos } from "@/queries/cerbos.edge";

export const useGetExpenseEdgeQuery = ({ id }: { id: string }) => {
	const { principal, activeOrganization } = useProfile();
	const { organization } = useOrganization();
	const { recordClientCheck } = useStats();
	const organizationKey = activeOrganization?.alias ?? "__no-org__";
	return useQuery({
		queryKey: [principal.id, "expenses", organizationKey, id],
		queryFn: async (): Promise<IExpenseResponse> => {
			const initial = await fetch(
				`${import.meta.env.VITE_API_HOST}/api/v1/expenses/${id}`,
				{
					headers: {
						"x-organization": activeOrganization?.alias || "",
					},
				},
			).then((res) => res.json());
			const data = ExpenseResponseSchema.parse(initial);

			const permissions = await cerbos.checkResource({
				principal,
				resource: {
					id: data.expense.id,
					kind: "app::expense",
					scope: organization.alias,
					attr: { ...data.expense } as unknown as Record<string, Value>,
				},
				actions: ["update", "delete", "approve"],
			});

			// DEMO LOG
			["update", "delete", "approve"].map((action) =>
				recordClientCheck({
					ts: new Date(),
					resourceKind: "app::expense",
					resourceId: data.expense.id,
					principalId: principal.id,
					scope: organization.alias,
					action,
					location: "client",
					allowed: permissions.isAllowed(action) || false,
				}),
			);

			return ExpenseResponseSchema.parse({
				expense: data.expense,
				permissions: {
					canView: true,
					canViewApprover: data.permissions.canViewApprover,
					canEdit: permissions.isAllowed("update") || false,
					canDelete: permissions.isAllowed("delete") || false,
					canApprove: permissions.isAllowed("approve") || false,
				},
			});
		},
	});
};
