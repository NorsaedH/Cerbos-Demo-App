import { Calendar, ChevronDown, Download } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ReportsContent() {
	return (
		<div>
			<div className="flex items-center justify-between border-b border-gray-200 p-4">
				<h2 className="text-2xl font-semibold text-slate-800">Reports</h2>
				<div className="flex items-center gap-2">
					<Button variant="outline" size="sm" className="gap-1">
						<Calendar className="h-4 w-4" />
						Last 30 days
						<ChevronDown className="h-4 w-4" />
					</Button>
					<Button variant="outline" size="sm" className="gap-1">
						<Download className="h-4 w-4" />
						Export
					</Button>
				</div>
			</div>
		</div>
	);
}
