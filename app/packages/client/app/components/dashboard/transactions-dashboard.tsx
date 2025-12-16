import { ArrowRight } from "lucide-react";
import { href, Link } from "react-router";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TransactionsTable } from "@/use-cases/transactions/components/transactions-table";
import { useListTransactionsQuery } from "@/use-cases/transactions/queries/listTransactionsQuery";

export function TransactionsDashboard() {
	const { data: transactions, isLoading, isError } = useListTransactionsQuery();

	if (isLoading || !transactions) {
		return (
			<div className="fixed inset-0 flex items-center justify-center bg-white">
				<div className="text-lg font-semibold">Loading...</div>
			</div>
		);
	}

	if (isError) {
		return (
			<div className="fixed inset-0 flex items-center justify-center bg-white">
				<div className="text-lg font-semibold">Error loading transactions</div>
			</div>
		);
	}

	const totalAmount = transactions.reduce(
		(sum, transaction) => sum + transaction.amount,
		0,
	);

	// Transform status to match dashboard display
	const getDisplayStatus = (status: string) => {
		switch (status) {
			case "COMPLETED":
				return "completed";
			case "PENDING":
				return "pending";
			case "FAILED":
				return "failed";
			case "CANCELLED":
				return "processing";
			default:
				return "pending";
		}
	};

	// Transform type to display format
	const getDisplayType = (type: string) => {
		switch (type) {
			case "DEPOSIT":
				return "Deposit";
			case "WITHDRAWAL":
				return "Withdrawal";
			case "TRANSFER":
				return "Transfer";
			case "PAYMENT":
				return "Payment";
			default:
				return type;
		}
	};

	const statusCounts = transactions.reduce(
		(acc, transaction) => {
			const displayStatus = getDisplayStatus(transaction.status);
			acc[displayStatus] = (acc[displayStatus] || 0) + 1;
			return acc;
		},
		{} as Record<string, number>,
	);

	const typeAmounts = transactions.reduce(
		(acc, transaction) => {
			const displayType = getDisplayType(transaction.transactionType);
			acc[displayType] = (acc[displayType] || 0) + transaction.amount;
			return acc;
		},
		{} as Record<string, number>,
	);

	const dailyVolume = transactions
		.filter((t) => getDisplayStatus(t.status) === "completed")
		.reduce((sum, transaction) => sum + transaction.amount, 0);

	return (
		<div className="flex flex-col h-full">
			<div className="border-b border-slate-200 p-4">
				<div className="flex items-center justify-between">
					<div className="flex items-center gap-2">
						<span className="text-2xl">💳</span>
						<h1 className="text-2xl font-semibold text-slate-800">
							Transactions Overview
						</h1>
					</div>
					<div className="flex gap-2">
						<Tabs defaultValue="transactions">
							<TabsList>
								<TabsTrigger value="transactions">Transactions</TabsTrigger>
								<TabsTrigger value="analytics">Analytics</TabsTrigger>
							</TabsList>
						</Tabs>
					</div>
				</div>
			</div>

			<div className="flex-1 overflow-auto p-4">
				<div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
					{/* Transaction Volume by Type */}
					<div>
						<div className="flex items-center justify-between mb-4">
							<h2 className="text-lg font-medium text-slate-800">
								Volume by Type
							</h2>
							<div className="text-sm text-slate-500">Today's Activity</div>
						</div>

						<div className="space-y-4">
							{Object.keys(typeAmounts).map((type) => (
								<div key={type} className="flex items-center justify-between">
									<div className="flex-1">
										<div className="text-sm font-medium mb-1">{type}</div>
										<div className="h-2 bg-slate-100 rounded-full overflow-hidden">
											<div
												className="h-full bg-purple-500 rounded-full"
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
								<div className="text-lg font-semibold">Daily Volume</div>
								<div className="text-2xl font-bold">
									$
									{dailyVolume.toLocaleString("en-US", {
										minimumFractionDigits: 0,
										maximumFractionDigits: 0,
									})}
								</div>
							</div>
						</div>
					</div>

					{/* Recent Transactions */}
					<div>
						<div className="flex items-center justify-between mb-4">
							<h2 className="text-lg font-medium text-slate-800">
								Recent Transactions
							</h2>
							<Link
								to={href("/transactions")}
								className="text-sm text-blue-600 hover:underline flex items-center"
							>
								View all <ArrowRight className="h-3 w-3 ml-1" />
							</Link>
						</div>

						<div className="space-y-6">
							{transactions.slice(0, 3).map((transaction) => {
								const displayStatus = getDisplayStatus(transaction.status);
								const displayType = getDisplayType(transaction.transactionType);
								return (
									<div key={transaction.id} className="flex flex-col">
										<div className="flex items-center justify-between mb-1">
											<div className="font-medium">
												{transaction.accountFrom || transaction.owner.name} →{" "}
												{transaction.accountTo || "Account"}
											</div>
											<div className="font-semibold">
												$
												{transaction.amount.toLocaleString("en-US", {
													minimumFractionDigits: 0,
													maximumFractionDigits: 0,
												})}
											</div>
										</div>
										<div className="flex items-center justify-between">
											<div className="text-sm text-slate-500">
												{displayType} • {transaction.createdAt}
											</div>
											<span
												className={`text-xs px-2 py-1 rounded-full ${
													displayStatus === "completed"
														? "bg-green-100 text-green-800"
														: displayStatus === "processing"
															? "bg-blue-100 text-blue-800"
															: displayStatus === "pending"
																? "bg-yellow-100 text-yellow-800"
																: "bg-red-100 text-red-800"
												}`}
											>
												{displayStatus}
											</span>
										</div>
									</div>
								);
							})}
						</div>
					</div>
				</div>

				{/* Transaction Status Summary */}
				<div className="mt-8">
					<div className="border rounded-md p-6">
						<h3 className="text-lg font-medium text-slate-800 mb-4">
							Transaction Status
						</h3>
						<div className="grid grid-cols-3 gap-4">
							{Object.entries(statusCounts).map(([status, count]) => (
								<div key={status} className="text-center">
									<div className="text-2xl font-bold text-slate-800">
										{count}
									</div>
									<div className="text-sm text-slate-500 capitalize">
										{status}
									</div>
								</div>
							))}
						</div>
					</div>
				</div>

				{/* Quick Stats */}
				<div className="mt-6 grid grid-cols-3 gap-4">
					<div className="border rounded-md p-4 text-center">
						<div className="text-2xl font-bold text-green-600">
							{statusCounts.completed || 0}
						</div>
						<div className="text-sm text-slate-500">Completed Today</div>
					</div>
					<div className="border rounded-md p-4 text-center">
						<div className="text-2xl font-bold text-blue-600">
							{statusCounts.processing + statusCounts.pending || 0}
						</div>
						<div className="text-sm text-slate-500">In Progress</div>
					</div>
					<div className="border rounded-md p-4 text-center">
						<div className="text-2xl font-bold text-slate-800">
							{transactions.length}
						</div>
						<div className="text-sm text-slate-500">Total Today</div>
					</div>
				</div>

				{/* Transactions Table */}
				<div className="mt-8">
					<div className="border rounded-md overflow-hidden">
						<TransactionsTable />
					</div>
				</div>
			</div>
		</div>
	);
}
