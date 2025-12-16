import { DashboardContent } from "@/components/dashboard/dashboard-content";

export function meta() {
	return [
		{ title: "CerbFinance" },
		{ name: "description", content: "Manage your expenses effortlessly" },
	];
}

export default function Home() {
	return <DashboardContent />;
}
