import { ArrowRight } from "lucide-react";
import { href, Link } from "react-router";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ExpensesTable } from "@/use-cases/expenses/components/expenses-table";
import { useListExpensesQuery } from "@/use-cases/expenses/queries/listExpensesQuery";

export function ExpensesDashboard() {
	const { data, isLoading, isError } = useListExpensesQuery();

	if (isLoading || !data) {
		return (
			<div className="fixed inset-0 flex items-center justify-center bg-white">
				<div className="text-lg font-semibold">Loading...</div>
			</div>
		);
	}
	if (isError) {
		return <div>Error loading expenses</div>;
	}

	const expenses = data || [];

	const totalAmount = expenses.reduce(
		(sum, expense) => sum + expense.amount,
		0,
	);

	const vendorTotals = expenses.reduce(
		(acc, expense) => {
			const vendor = expense.vendor as keyof typeof acc;
			acc[vendor] = (acc[vendor] || 0) + expense.amount;
			return acc;
		},
		{} as Record<string, number>,
	);

	return (
		<div className="flex flex-col h-full">
			<div className="border-b border-slate-200 p-4">
				<div className="flex items-center justify-between">
					<div className="flex items-center gap-2">
						<span className="text-2xl">📝</span>
						<h1 className="text-2xl font-semibold text-slate-800">
							Expenses Overview
						</h1>
					</div>
					<div className="flex gap-2">
						<Tabs defaultValue="expenses">
							<TabsList>
								<TabsTrigger value="expenses">Expenses</TabsTrigger>
								<TabsTrigger value="reports">Reports</TabsTrigger>
							</TabsList>
						</Tabs>
					</div>
				</div>
			</div>

			<div className="flex-1 overflow-auto p-4">
				<div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
					{/* Expenses by Vendor */}
					<div>
						<div className="flex items-center justify-between mb-4">
							<h2 className="text-lg font-medium text-slate-800">
								Expenses by Vendor
							</h2>
							<div className="text-sm text-slate-500">Since Aug 2023</div>
						</div>

						<div className="space-y-4">
							{Object.keys(vendorTotals).map((vendor) => (
								<div key={vendor} className="flex items-center justify-between">
									<div className="flex-1">
										<div className="text-sm font-medium mb-1">{vendor}</div>
										<div className="h-2 bg-slate-100 rounded-full overflow-hidden">
											<div
												className="h-full bg-blue-500 rounded-full"
												style={{
													width: `${
														(vendorTotals[vendor] / totalAmount) * 100
													}%`,
												}}
											/>
										</div>
									</div>
									<div className="ml-4 text-right font-medium">
										$
										{vendorTotals[vendor].toLocaleString("en-US", {
											minimumFractionDigits: 2,
											maximumFractionDigits: 2,
										})}
									</div>
								</div>
							))}

							<div className="flex items-center justify-between pt-4 border-t border-slate-200 mt-6">
								<div className="text-lg font-semibold">Total Spent</div>
								<div className="text-2xl font-bold">
									$
									{totalAmount.toLocaleString("en-US", {
										minimumFractionDigits: 2,
										maximumFractionDigits: 2,
									})}
								</div>
							</div>
						</div>
					</div>

					{/* Recent Activity */}
					<div>
						<div className="flex items-center justify-between mb-4">
							<h2 className="text-lg font-medium text-slate-800">
								Recent Expenses
							</h2>
							<Link
								to={href("/expenses")}
								className="text-sm text-blue-600 hover:underline flex items-center"
							>
								View all <ArrowRight className="h-3 w-3 ml-1" />
							</Link>
						</div>

						<div className="space-y-6">
							{expenses.slice(0, 3).map((item, index) => (
								<div key={index} className="flex flex-col">
									<div className="flex items-center justify-between mb-1">
										<div className="font-medium">{item.vendor}</div>
										<div className="font-semibold">
											$
											{item.amount.toLocaleString("en-US", {
												minimumFractionDigits: 2,
												maximumFractionDigits: 2,
											})}
										</div>
									</div>
									<div className="text-sm text-slate-500">
										{item.owner.name}{" "}
										<span className="text-slate-400">{item.createdAt}</span>
									</div>
								</div>
							))}
						</div>
					</div>
				</div>

				{/* Expenses Table */}
				<div className="mt-8">
					<div className="border rounded-md overflow-hidden">
						<ExpensesTable />
					</div>
				</div>
			</div>
		</div>
	);
}
