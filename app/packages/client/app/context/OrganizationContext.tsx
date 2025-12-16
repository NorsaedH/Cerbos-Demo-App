import { createContext, useContext, useEffect, useMemo } from "react";
import { useNavigate } from "react-router";
import { type Organization, useProfile } from "./ProfileContext";

type OrganizationProviderProps = { children: React.ReactNode };

interface IOrganizationContext {
	organization: Organization;
}

const OrganizationContext = createContext<IOrganizationContext | undefined>(
	undefined,
);

export const OrganizationProvider = ({
	children,
}: OrganizationProviderProps) => {
	const profile = useProfile();
	const navigate = useNavigate();
	const { activeOrganization, isActiveOrganizationHydrated } = profile;

	useEffect(() => {
		if (!isActiveOrganizationHydrated || activeOrganization) {
			return;
		}

		navigate("/select-organization");
	}, [activeOrganization, isActiveOrganizationHydrated, navigate]);

	const value = useMemo<IOrganizationContext | undefined>(() => {
		if (!activeOrganization) {
			return undefined;
		}

		return {
			organization: activeOrganization,
		};
	}, [activeOrganization]);

	if (!isActiveOrganizationHydrated) {
		return <p>Loading organization</p>;
	}

	if (!activeOrganization || !value) {
		return <p>Loading organization</p>;
	}

	return (
		<OrganizationContext.Provider value={value}>
			{children}
		</OrganizationContext.Provider>
	);
};

export const useOrganization = () => {
	const context = useContext(OrganizationContext);
	if (context === undefined) {
		throw new Error(
			"useOrganization must be used within a OrganizationProvider",
		);
	}

	return context;
};
