import { useOidcAccessToken, useOidcUser } from "@axa-fr/react-oidc";

import type { Principal } from "node_modules/@cerbos/embedded/lib/protobuf/cerbos/engine/v1/engine";
import {
	createContext,
	type ReactNode,
	useCallback,
	useContext,
	useEffect,
	useMemo,
} from "react";
import {
	createJSONSessionStorageHandlers,
	useHydratedSessionStorage,
} from "@/hooks/useHydratedSessionStorage";

type ProfileProviderProps = { children: ReactNode };

export interface Organization {
	id: string;
	alias: string;
	displayName: string;
}

interface IProfileContext {
	principal: Principal;
	organizations: Organization[];
	activeOrganization: Organization | null;
	setActiveOrganization: (org: Organization | null) => void;
	isActiveOrganizationHydrated: boolean;
}

const ProfileContext = createContext<IProfileContext | undefined>(undefined);

const ACTIVE_ORGANIZATION_KEY = "activeOrganization";

export const ProfileProvider = ({ children }: ProfileProviderProps) => {
	const { accessTokenPayload } = useOidcAccessToken();
	const { oidcUser } = useOidcUser();
	const activeOrganizationStorageHandlers = useMemo(
		() =>
			createJSONSessionStorageHandlers<Organization | null>(
				ACTIVE_ORGANIZATION_KEY,
			),
		[],
	);
	const {
		value: activeOrganization,
		setValue: setActiveOrganizationState,
		isHydrated: hasHydratedActiveOrganization,
	} = useHydratedSessionStorage<Organization | null>({
		fallbackValue: null,
		...activeOrganizationStorageHandlers,
		shouldRemove: (organization) => organization === null,
	});

	// Memoize organizations array
	const organizations = useMemo(() => {
		if (!accessTokenPayload) {
			return [];
		}

		const tokenOrgs = accessTokenPayload.organization as unknown as Record<
			string,
			{ id: string; displayName: string[] }
		>[];

		if (!tokenOrgs || !tokenOrgs[0]) {
			return [];
		}

		return Object.entries(tokenOrgs[0]).map(([alias, details]) => ({
			id: details.id,
			alias,
			displayName: details.displayName[0] || "",
		}));
	}, [accessTokenPayload?.organization, accessTokenPayload]);

	// Validate and update activeOrganization when organizations change
	useEffect(() => {
		if (!accessTokenPayload || !activeOrganization) {
			return;
		}

		const isValid = organizations.some(
			(org) => org.id === activeOrganization.id,
		);

		if (!isValid) {
			setActiveOrganizationState(null);
		}
	}, [
		accessTokenPayload,
		activeOrganization,
		organizations,
		setActiveOrganizationState,
	]);

	useEffect(() => {
		if (!hasHydratedActiveOrganization) {
			return;
		}

		if (activeOrganization || organizations.length !== 1) {
			return;
		}

		const firstOrg = organizations[0];
		if (firstOrg) {
			setActiveOrganizationState(firstOrg);
		}
	}, [
		activeOrganization,
		hasHydratedActiveOrganization,
		organizations,
		setActiveOrganizationState,
	]);

	// Custom setActiveOrganization handler that also updates sessionStorage
	const handleSetActiveOrganization = useCallback(
		(organization: Organization | null) => {
			setActiveOrganizationState(organization);
		},
		[setActiveOrganizationState],
	);

	const value = useMemo<IProfileContext>(
		() => ({
			principal: {
				id: accessTokenPayload.preferred_username,
				roles:
					(accessTokenPayload.roles as Record<string, string[]>)?.[
						import.meta.env.VITE_CLIENT_ID
					] || [],
				policyVersion: "default",
				scope: "",
				attr: {
					region: accessTokenPayload.region,
					department: accessTokenPayload.department,
					firstName: accessTokenPayload.given_name,
					lastName: accessTokenPayload.family_name,
					organizationId: activeOrganization?.id,
					organizations: organizations.map((org) => org.alias),
				},
			},
			organizations,
			activeOrganization,
			setActiveOrganization: handleSetActiveOrganization,
			isActiveOrganizationHydrated: hasHydratedActiveOrganization,
		}),
		[
			accessTokenPayload,
			activeOrganization,
			hasHydratedActiveOrganization,
			handleSetActiveOrganization,
			organizations,
		],
	);

	if (!oidcUser || !accessTokenPayload) {
		return <p>Loading profile</p>;
	}

	return (
		<ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>
	);
};

export const useProfile = () => {
	const context = useContext(ProfileContext);
	if (context === undefined) {
		throw new Error("useProfile must be used within a ProfileContext");
	}

	return context;
};
