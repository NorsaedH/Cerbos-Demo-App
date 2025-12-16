import { ArrowRight } from "lucide-react";
import { href, Link } from "react-router";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ClaimsTable } from "@/use-cases/claims/components/claims-table";
import { useListClaimsQuery } from "@/use-cases/claims/queries/listClaimsQuery";

export function ClaimsDashboard() {
	const { data: claims, isLoading, isError } = useListClaimsQuery();

	if (isLoading || !claims) {
		return (
			<div className="fixed inset-0 flex items-center justify-center bg-white">
				<div className="text-lg font-semibold">Loading...</div>
			</div>
		);
	}

	if (isError) {
		return (
			<div className="fixed inset-0 flex items-center justify-center bg-white">
				<div className="text-lg font-semibold">Error loading claims</div>
			</div>
		);
	}

	const totalAmount = claims.reduce((sum, claim) => sum + claim.amount, 0);

	// Transform status to match dashboard display
	const getDisplayStatus = (status: string) => {
		switch (status) {
			case "APPROVED":
				return "approved";
			case "UNDER_REVIEW":
				return "under_review";
			case "SUBMITTED":
				return "pending";
			case "REJECTED":
				return "rejected";
			case "PAID":
				return "processing";
			default:
				return "pending";
		}
	};

	const statusCounts = claims.reduce(
		(acc, claim) => {
			const displayStatus = getDisplayStatus(claim.status);
			acc[displayStatus] = (acc[displayStatus] || 0) + 1;
			return acc;
		},
		{} as Record<string, number>,
	);

	const typeAmounts = claims.reduce(
		(acc, claim) => {
			acc[claim.claimType] = (acc[claim.claimType] || 0) + claim.amount;
			return acc;
		},
		{} as Record<string, number>,
	);

	return (
		<div className="flex flex-col h-full">
			<div className="border-b border-slate-200 p-4">
				<div className="flex items-center justify-between">
					<div className="flex items-center gap-2">
						<span className="text-2xl">📋</span>
						<h1 className="text-2xl font-semibold text-slate-800">
							Claims Overview
						</h1>
					</div>
					<div className="flex gap-2">
						<Tabs defaultValue="claims">
							<TabsList>
								<TabsTrigger value="claims">Claims</TabsTrigger>
								<TabsTrigger value="reports">Reports</TabsTrigger>
							</TabsList>
						</Tabs>
					</div>
				</div>
			</div>

			<div className="flex-1 overflow-auto p-4">
				<div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
					{/* Claims by Type */}
					<div>
						<div className="flex items-center justify-between mb-4">
							<h2 className="text-lg font-medium text-slate-800">
								Claims by Type
							</h2>
							<div className="text-sm text-slate-500">Total Processing</div>
						</div>

						<div className="space-y-4">
							{Object.keys(typeAmounts).map((type) => (
								<div key={type} className="flex items-center justify-between">
									<div className="flex-1">
										<div className="text-sm font-medium mb-1">{type}</div>
										<div className="h-2 bg-slate-100 rounded-full overflow-hidden">
											<div
												className="h-full bg-blue-500 rounded-full"
												style={{
													width: `${(typeAmounts[type] / totalAmount) * 100}%`,
												}}
											/>
										</div>
									</div>
									<div className="ml-4 text-right font-medium">
										$
										{typeAmounts[type].toLocaleString("en-US", {
											minimumFractionDigits: 0,
											maximumFractionDigits: 0,
										})}
									</div>
								</div>
							))}

							<div className="flex items-center justify-between pt-4 border-t border-slate-200 mt-6">
								<div className="text-lg font-semibold">Total Claims Value</div>
								<div className="text-2xl font-bold">
									$
									{totalAmount.toLocaleString("en-US", {
										minimumFractionDigits: 0,
										maximumFractionDigits: 0,
									})}
								</div>
							</div>
						</div>
					</div>

					{/* Recent Claims */}
					<div>
						<div className="flex items-center justify-between mb-4">
							<h2 className="text-lg font-medium text-slate-800">
								Recent Claims
							</h2>
							<Link
								to={href("/claims")}
								className="text-sm text-blue-600 hover:underline flex items-center"
							>
								View all <ArrowRight className="h-3 w-3 ml-1" />
							</Link>
						</div>

						<div className="space-y-6">
							{claims.slice(0, 3).map((claim) => {
								const displayStatus = getDisplayStatus(claim.status);
								return (
									<div key={claim.id} className="flex flex-col">
										<div className="flex items-center justify-between mb-1">
											<div className="font-medium">{claim.owner.name}</div>
											<div className="font-semibold">
												$
												{claim.amount.toLocaleString("en-US", {
													minimumFractionDigits: 0,
													maximumFractionDigits: 0,
												})}
											</div>
										</div>
										<div className="flex items-center justify-between">
											<div className="text-sm text-slate-500">
												{claim.claimType} • {claim.createdAt}
											</div>
											<span
												className={`text-xs px-2 py-1 rounded-full ${
													displayStatus === "approved"
														? "bg-green-100 text-green-800"
														: displayStatus === "processing"
															? "bg-blue-100 text-blue-800"
															: displayStatus === "pending"
																? "bg-yellow-100 text-yellow-800"
																: "bg-orange-100 text-orange-800"
												}`}
											>
												{displayStatus.replace("_", " ")}
											</span>
										</div>
									</div>
								);
							})}
						</div>
					</div>
				</div>

				{/* Status Summary */}
				<div className="mt-8">
					<div className="border rounded-md p-6">
						<h3 className="text-lg font-medium text-slate-800 mb-4">
							Claims Processing Status
						</h3>
						<div className="grid grid-cols-4 gap-4">
							{Object.entries(statusCounts).map(([status, count]) => (
								<div key={status} className="text-center">
									<div className="text-2xl font-bold text-slate-800">
										{count}
									</div>
									<div className="text-sm text-slate-500 capitalize">
										{status.replace("_", " ")}
									</div>
								</div>
							))}
						</div>
					</div>
				</div>

				{/* Claims Table */}
				<div className="mt-8">
					<div className="border rounded-md overflow-hidden">
						<ClaimsTable />
					</div>
				</div>
			</div>
		</div>
	);
}
