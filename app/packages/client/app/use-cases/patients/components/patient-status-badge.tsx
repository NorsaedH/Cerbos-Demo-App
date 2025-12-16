import { Badge } from "@/components/ui/badge";

export function PatientStatusBadge({ status }: { status: string }) {
	let badgeClass = "";

	switch (status.toLowerCase()) {
		case "active":
			badgeClass = "bg-green-50 text-green-600 border-green-200";
			break;
		case "inactive":
			badgeClass = "bg-gray-50 text-gray-600 border-gray-200";
			break;
		case "discharged":
			badgeClass = "bg-blue-50 text-blue-600 border-blue-200";
			break;
		case "transferred":
			badgeClass = "bg-yellow-50 text-yellow-600 border-yellow-200";
			break;
		default:
			badgeClass = "bg-slate-50 text-slate-600 border-slate-200";
	}

	return <Badge className={badgeClass}>{status}</Badge>;
}
