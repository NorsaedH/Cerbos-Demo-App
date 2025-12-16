import { Badge } from "@/components/ui/badge";

export function StatusBadge({ status }: { status: string }) {
	let badgeClass = "";

	switch (status.toLowerCase()) {
		case "approved":
			badgeClass = "bg-green-50 text-green-600 border-green-200";
			break;
		case "pending":
			badgeClass = "bg-yellow-50 text-yellow-600 border-yellow-200";
			break;
		case "rejected":
			badgeClass = "bg-red-50 text-red-600 border-red-200";
			break;
		default:
			badgeClass = "bg-slate-50 text-slate-600 border-slate-200";
	}

	return <Badge className={badgeClass}>{status}</Badge>;
}
