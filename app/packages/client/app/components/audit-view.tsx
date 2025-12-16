import { X } from "lucide-react";
import { useEffect, useMemo, useRef } from "react";
import { useStats } from "@/context/StatsContext";
import { cn } from "@/lib/utils";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "./ui/table";

interface AuditWindowProps {
	isOpen: boolean;
	onClose: () => void;
}

function getBadgeColor(source: "server" | "client" | "ai-llm" | "api-gateway") {
	switch (source) {
		case "server":
			return "bg-blue-300";
		case "client":
			return "bg-orange-300";
		case "ai-llm":
			return "bg-purple-300";
		case "api-gateway":
			return "bg-pink-300";
	}
}

export function AuditView({ isOpen, onClose }: AuditWindowProps) {
	const messagesEndRef = useRef<HTMLDivElement>(null);

	const { stats, pollerEnabled, reset } = useStats();

	const checks = useMemo(
		() =>
			[...stats.clientChecks, ...stats.serverChecks]
				.sort((a, b) => b.ts.getTime() - a.ts.getTime())
				.splice(0, 100),
		[stats.clientChecks, stats.serverChecks],
	);
	useEffect(() => {
		pollerEnabled(isOpen);
	}, [isOpen, pollerEnabled]);

	if (!isOpen) return null;

	return (
		<div className="absolute bottom-[60px] left-0 w-[1000px] border border-slate-200 bg-white ">
			<div className="flex items-center justify-between border-b border-slate-200 p-4">
				<h3 className="font-medium">Authorization Checks</h3>
				<div className="flex items-center justify-between">
					<Button
						variant="outline"
						size="sm"
						onClick={() => {
							reset();
						}}
					>
						Reset
					</Button>
					<Button variant="ghost" size="sm" onClick={onClose}>
						<X className="h-4 w-4" />
					</Button>
				</div>
			</div>
			<div className="h-[400px] overflow-y-auto">
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead>Timestamp</TableHead>
							<TableHead>Resource</TableHead>
							<TableHead>Resource ID</TableHead>
							<TableHead>Action</TableHead>
							<TableHead>Result</TableHead>
							<TableHead>Location</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{checks.map((check, i) => (
							<TableRow key={i} className="hover:bg-slate-50 text-xs">
								<TableCell>{check.ts.toLocaleString()}</TableCell>
								<TableCell className="font-bold font-mono">
									{check.resourceKind}
								</TableCell>
								<TableCell className="font-bold font-mono">
									{check.resourceId}
								</TableCell>
								<TableCell className="font-bold font-mono">
									{check.action}
								</TableCell>
								<TableCell>
									{check.allowed ? (
										<Badge className="text-xs text-black bg-green-300">
											ALLOW
										</Badge>
									) : (
										<Badge className="text-xs text-black bg-red-300">
											DENY
										</Badge>
									)}
								</TableCell>
								<TableCell>
									<Badge
										className={cn(
											getBadgeColor(check.location),
											"text-xs text-black",
										)}
									>
										{check.location.toUpperCase()}
									</Badge>
								</TableCell>
							</TableRow>
						))}
					</TableBody>
				</Table>
				<div ref={messagesEndRef} />
			</div>
		</div>
	);
}
