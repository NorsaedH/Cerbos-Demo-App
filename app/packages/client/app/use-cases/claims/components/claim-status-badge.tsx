import { Badge } from "@/components/ui/badge";

export function ClaimStatusBadge({ status }: { status: string }) {
	let badgeClass = "";

	switch (status.toLowerCase()) {
		case "approved":
			badgeClass = "bg-green-50 text-green-600 border-green-200";
			break;
		case "submitted":
			badgeClass = "bg-blue-50 text-blue-600 border-blue-200";
			break;
		case "under_review":
			badgeClass = "bg-yellow-50 text-yellow-600 border-yellow-200";
			break;
		case "rejected":
			badgeClass = "bg-red-50 text-red-600 border-red-200";
			break;
		case "paid":
			badgeClass = "bg-purple-50 text-purple-600 border-purple-200";
			break;
		default:
			badgeClass = "bg-slate-50 text-slate-600 border-slate-200";
	}

	return <Badge className={badgeClass}>{status.replace("_", " ")}</Badge>;
}
