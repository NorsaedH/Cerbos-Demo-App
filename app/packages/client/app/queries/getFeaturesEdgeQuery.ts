import type { UIPermissions } from "@cerbos-hub-demo/shared";
import { UIPermissionsSchema } from "@cerbos-hub-demo/shared";
import { useQuery } from "@tanstack/react-query";
import { useOrganization } from "../context/OrganizationContext";
import { useProfile } from "../context/ProfileContext";
import { useStats } from "../context/StatsContext";
import { cerbos } from "./cerbos.edge";

export const useGetFeaturesEdgeQuery = () => {
	const { organization } = useOrganization();
	const { recordClientCheck } = useStats();
	const { principal } = useProfile();
	return useQuery({
		queryKey: [principal.id, "entitlements"],
		queryFn: async (): Promise<UIPermissions> => {
			const permissions = await cerbos.checkResource({
				principal,
				resource: {
					kind: "app::entitlements",
					id: "entitlements",
					scope: organization.alias,
					attr: {},
				},
				actions: ["admin", "expenses", "reports", "tax"],
			});

			// DEMO LOG
			["admin", "expenses", "reports", "tax"].map((action) =>
				recordClientCheck({
					ts: new Date(),
					resourceKind: "app::entitlements",
					resourceId: action,
					scope: organization.alias,
					principalId: principal.id,
					action: "ACCESS",
					location: "client",
					allowed: permissions.isAllowed(action) || false,
				}),
			);

			return UIPermissionsSchema.parse({
				expenses: permissions.isAllowed("expenses") || false,
				reports: permissions.isAllowed("reports") || false,
				admin: permissions.isAllowed("admin") || false,
				tax: permissions.isAllowed("tax") || false,
				loans: false,
				patients: false,
				transactions: false,
				claims: false,
			});
		},
	});
};
