import type { ITransaction } from "@cerbos-hub-demo/shared";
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
import { useListTransactionsQuery } from "../queries/listTransactionsQuery";
import { TransactionStatusBadge } from "./transaction-status-badge";

export function TransactionsTable() {
	const { data, isLoading, isError } = useListTransactionsQuery();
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
				<div className="text-lg font-semibold">Error loading transactions</div>
			</div>
		);
	}

	return (
		<div className="flex flex-col h-full">
			<div className="border-b border-slate-200 p-4">
				<div className="flex items-center justify-between">
					<h1 className="text-2xl font-semibold text-slate-800">
						Transactions
					</h1>
					<Link to={href(`/transactions/create`)}>
						<Button className="flex items-center gap-1">
							<Plus className="h-4 w-4" />
							New Transaction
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
							placeholder="Search transactions..."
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
								<SelectItem value="completed">Completed</SelectItem>
								<SelectItem value="pending">Pending</SelectItem>
								<SelectItem value="failed">Failed</SelectItem>
								<SelectItem value="cancelled">Cancelled</SelectItem>
							</SelectContent>
						</Select>

						<Select defaultValue="all">
							<SelectTrigger className="w-[160px]">
								<SelectValue placeholder="Type" />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="all">All Types</SelectItem>
								<SelectItem value="deposit">Deposit</SelectItem>
								<SelectItem value="withdrawal">Withdrawal</SelectItem>
								<SelectItem value="transfer">Transfer</SelectItem>
								<SelectItem value="payment">Payment</SelectItem>
							</SelectContent>
						</Select>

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
							<TableHead className="w-[120px]">Reference</TableHead>
							<TableHead>Date</TableHead>
							<TableHead>Type</TableHead>
							<TableHead>Description</TableHead>
							<TableHead className="text-right">Amount</TableHead>
							<TableHead>Status</TableHead>
							<TableHead>User</TableHead>
							<TableHead className="w-[70px]"></TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{data.map((transaction) => (
							<TableRow key={transaction.id} className="hover:bg-slate-50">
								<TableCell className="font-medium">
									<Link
										to={`/transactions/${transaction.id}`}
										className="text-blue-600 hover:underline"
									>
										{transaction.reference}
									</Link>
								</TableCell>
								<TableCell>{transaction.createdAt}</TableCell>
								<TableCell>{transaction.transactionType}</TableCell>
								<TableCell>{transaction.description}</TableCell>
								<TableCell className="text-right">
									{transaction.currency} {transaction.amount.toLocaleString()}
								</TableCell>
								<TableCell>
									<TransactionStatusBadge status={transaction.status} />
								</TableCell>
								<TableCell>{transaction.owner.name}</TableCell>
								<TableCell>
									<ActionMenu transaction={transaction} />
								</TableCell>
							</TableRow>
						))}
					</TableBody>
				</Table>
			</div>
		</div>
	);
}

function ActionMenu({ transaction }: { transaction: ITransaction }) {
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
					<Link to={`/transactions/${transaction.id}`} className="w-full">
						View details
					</Link>
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
