import { Outlet } from "react-router";
import { ProfileProvider } from "./context/ProfileContext";
import { StatsChecker, StatsProvider } from "./context/StatsContext";

export default function AppAuthenticatedLayout() {
	return (
		<ProfileProvider>
			<StatsProvider>
				<StatsChecker />
				<Outlet />
			</StatsProvider>
		</ProfileProvider>
	);
}
