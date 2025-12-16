import type { UIPermissions } from "@cerbos-hub-demo/shared";
import { UIPermissionsSchema } from "@cerbos-hub-demo/shared";
import { useQuery } from "@tanstack/react-query";
import { useOrganization } from "@/context/OrganizationContext";
import { useStats } from "@/context/StatsContext";
import { useProfile } from "../context/ProfileContext";

const actions = [
	"admin",
	"expenses",
	"reports",
	"tax",
	"claims",
	"transactions",
	"patients",
	"loans",
] as const;

export const useGetFeaturesQuery = () => {
	const { principal, activeOrganization } = useProfile();
	const { organization } = useOrganization();
	const { recordClientCheck } = useStats();
	return useQuery({
		queryKey: [principal.id, "entitlements"],
		queryFn: async (): Promise<UIPermissions> => {
			const json: unknown = await fetch(
				`${import.meta.env.VITE_API_HOST}/api/v1/me`,
				{
					headers: {
						"x-organization": activeOrganization?.alias || "",
					},
				},
			).then((res) => res.json());
			const data = json as { entitlements?: unknown };
			const entitlements = UIPermissionsSchema.parse(
				data.entitlements || {
					admin: false,
					reports: false,
					expenses: false,
					tax: false,
					claims: false,
					transactions: false,
					patients: false,
					loans: false,
				},
			);
			// TEMP UNTIL EPDP ENABLED
			actions.map((action) =>
				recordClientCheck({
					ts: new Date(),
					resourceKind: "app::entitlements",
					resourceId: action,
					scope: organization.alias,
					principalId: principal.id,
					action: "ACCESS",
					location: "client",
					allowed: entitlements[action] || false,
				}),
			);
			return entitlements;
		},
	});
};
