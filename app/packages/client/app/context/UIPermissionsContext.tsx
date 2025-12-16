import type { UIPermissions } from "@cerbos-hub-demo/shared";
import { createContext, useContext, useMemo } from "react";
import { useGetFeaturesQuery } from "@/queries/getFeaturesQuery";

type UIPermissionsProviderProps = { children: React.ReactNode };

const UIPermissionsContext = createContext<UIPermissions | undefined>(
	undefined,
);

const DEFAULT_PERMISSIONS: UIPermissions = {
	expenses: false,
	reports: false,
	admin: false,
	tax: false,
	loans: false,
	patients: false,
	transactions: false,
	claims: false,
};

export const UIPermissionsProvider = ({
	children,
}: UIPermissionsProviderProps) => {
	const { data } = useGetFeaturesQuery();

	const permissions = useMemo<UIPermissions>(
		() => ({
			...DEFAULT_PERMISSIONS,
			...data,
			loans: true,
			patients: true,
			transactions: true,
			claims: true,
		}),
		[data],
	);

	return (
		<UIPermissionsContext.Provider value={permissions}>
			{children}
		</UIPermissionsContext.Provider>
	);
};

export const useUIPermissions = () => {
	const context = useContext(UIPermissionsContext);
	if (context === undefined) {
		throw new Error(
			"useUIPermissions must be used within a UIPermissionsContext",
		);
	}

	return context;
};
