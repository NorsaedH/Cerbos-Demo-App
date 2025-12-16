import type { IExpense } from "@cerbos-hub-demo/shared";
import {
	ChevronDown,
	Download,
	Filter,
	MoreHorizontal,
	Plus,
	Search,
} from "lucide-react";
import { useState } from "react";
import { href, Link } from "react-router";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { useListExpensesQuery } from "../queries/listExpensesQuery";
import { StatusBadge } from "./status-badge";

export function ExpensesTable() {
	const { data, isLoading, isError } = useListExpensesQuery();
	const [searchTerm, setSearchTerm] = useState("");

	if (isLoading || !data) {
		return (
			<div className="fixed inset-0 flex items-center justify-center bg-white">
				<div className="text-lg font-semibold">Loading...</div>
			</div>
		);
	}

	if (isError) {
		return (
			<div className="fixed inset-0 flex items-center justify-center bg-white">
				<div className="text-lg font-semibold">Error loading expenses</div>
			</div>
		);
	}

	return (
		<div className="flex flex-col h-full">
			<div className="border-b border-slate-200 p-4">
				<div className="flex items-center justify-between">
					<h1 className="text-2xl font-semibold text-slate-800">Expenses</h1>
					<Link to={href(`/expenses/create`)}>
						<Button className="flex items-center gap-1">
							<Plus className="h-4 w-4" />
							New Expense
						</Button>
					</Link>
				</div>
			</div>

			<div className="p-4 border-b border-slate-200">
				<div className="flex flex-wrap items-center gap-3">
					<div className="relative flex-1 min-w-[240px]">
						<Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
						<Input
							type="search"
							placeholder="Search expenses..."
							className="pl-10"
							value={searchTerm}
							onChange={(e) => setSearchTerm(e.target.value)}
						/>
					</div>

					<div className="flex items-center gap-2">
						<Button variant="outline" className="flex items-center gap-1">
							<Filter className="h-4 w-4" />
							Filter
							<ChevronDown className="h-3 w-3 opacity-50" />
						</Button>

						<Select defaultValue="all">
							<SelectTrigger className="w-[160px]">
								<SelectValue placeholder="Status" />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="all">All Statuses</SelectItem>
								<SelectItem value="approved">Approved</SelectItem>
								<SelectItem value="pending">Pending</SelectItem>
								<SelectItem value="rejected">Rejected</SelectItem>
							</SelectContent>
						</Select>

						{/* <Select defaultValue="all">
              <SelectTrigger className="w-[160px]">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                <SelectItem value="transportation">Transportation</SelectItem>
                <SelectItem value="meals">Meals</SelectItem>
                <SelectItem value="accommodation">Accommodation</SelectItem>
                <SelectItem value="travel">Travel</SelectItem>
                <SelectItem value="office">Office Supplies</SelectItem>
              </SelectContent>
            </Select> */}

						<Button variant="outline" className="flex items-center gap-1">
							<Download className="h-4 w-4" />
							Export
						</Button>
					</div>
				</div>
			</div>

			<div className="flex-1 overflow-auto p-4">
				<Table>
					<TableHeader className="bg-slate-50">
						<TableRow>
							<TableHead className="w-[120px]">Expense ID</TableHead>
							<TableHead>Submitter</TableHead>
							<TableHead>Date</TableHead>
							<TableHead>Vendor</TableHead>
							<TableHead className="text-right">Amount</TableHead>
							<TableHead>Status</TableHead>
							<TableHead className="w-[70px]"></TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{data.map((expense) => (
							<TableRow key={expense.id} className="hover:bg-slate-50">
								<TableCell className="font-medium">
									<Link
										to={`/expenses/${expense.id}`}
										className="text-blue-600 hover:underline"
									>
										{expense.id}
									</Link>
								</TableCell>
								<TableCell>{expense.owner.name}</TableCell>
								<TableCell>{expense.createdAt}</TableCell>
								<TableCell>{expense.vendor}</TableCell>
								<TableCell className="text-right">
									${expense.amount.toFixed(2)}
								</TableCell>
								<TableCell>
									<StatusBadge status={expense.status} />
								</TableCell>
								<TableCell>
									<ActionMenu expense={expense} />
								</TableCell>
							</TableRow>
						))}
					</TableBody>
				</Table>
			</div>
		</div>
	);
}

function ActionMenu({ expense }: { expense: IExpense }) {
	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<Button variant="ghost" size="icon" className="h-8 w-8">
					<MoreHorizontal className="h-4 w-4" />
					<span className="sr-only">Open menu</span>
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end">
				<DropdownMenuItem>
					<Link to={`/expenses/${expense.id}`} className="w-full">
						View details
					</Link>
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
