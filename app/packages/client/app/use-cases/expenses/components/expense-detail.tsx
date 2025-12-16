import {
	ArrowLeft,
	Check,
	CheckCheckIcon,
	Download,
	Edit,
	LoaderIcon,
	Printer,
	Receipt,
	Trash,
	X,
} from "lucide-react";
import { href, Link, useNavigate } from "react-router";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { useApproveExpenseMutation } from "../queries/approveExpenseMutation";
import { useDeleteExpenseMutation } from "../queries/deleteExpenseMutation";
import { useGetExpenseQuery } from "../queries/getExpenseQuery";
import { StatusBadge } from "./status-badge";

export function ExpenseDetail({ id }: { id: string }) {
	const navigate = useNavigate();
	const { data, isLoading, refetch } = useGetExpenseQuery({ id });

	const { mutate: approveMutation, isPending } = useApproveExpenseMutation({
		id,
		onSuccess: () => {
			refetch();
		},
	});

	const { mutate: deleteExpense, isPending: isDeleting } =
		useDeleteExpenseMutation({
			id,
			onSuccess: () => {
				navigate("/expenses");
			},
		});

	if (isLoading) {
		return (
			<div className="fixed inset-0 flex items-center justify-center bg-white">
				<div className="text-lg font-semibold">Loading...</div>
			</div>
		);
	}

	if (!data) {
		return (
			<div className="flex flex-col items-center justify-center p-8">
				<h2 className="text-xl font-semibold">Expense not found</h2>
				<Link to={href(`/expenses`)} className="mt-4">
					<Button variant="outline">Back to Expenses</Button>
				</Link>
			</div>
		);
	}

	const { expense, permissions } = data;

	return (
		<div className="flex flex-col h-full">
			<div className="border-b border-slate-200 p-4">
				<div className="flex items-center justify-between">
					<div className="flex items-center gap-3">
						<Link to={href("/expenses")}>
							<Button variant="ghost" size="icon" className="h-8 w-8">
								<ArrowLeft className="h-4 w-4" />
							</Button>
						</Link>
						<h1 className="text-2xl font-semibold text-slate-800">
							Expense Details
						</h1>
						<StatusBadge status={expense.status} />
					</div>
					<div className="flex items-center gap-2">
						<Button variant="outline" className="flex items-center gap-1">
							<Printer className="h-4 w-4" />
							Print
						</Button>
						<Button variant="outline" className="flex items-center gap-1">
							<Download className="h-4 w-4" />
							Download
						</Button>
					</div>
				</div>
			</div>

			<div className="flex flex-1 overflow-hidden">
				<div className="flex-1 overflow-auto p-4">
					<div className="grid grid-cols-1 md:grid-cols-3 gap-6">
						<div className="md:col-span-2 space-y-6">
							<Card>
								<CardHeader className="pb-3">
									<CardTitle>Expense Information</CardTitle>
									<CardDescription>Details about this expense</CardDescription>
								</CardHeader>
								<CardContent>
									<div className="grid grid-cols-2 gap-4">
										<div>
											<h3 className="text-sm font-medium text-slate-500">
												Submitted By
											</h3>
											<p className="mt-1">{expense.owner.name}</p>
										</div>
										<div>
											<h3 className="text-sm font-medium text-slate-500">
												Date
											</h3>
											<p className="mt-1">{expense.createdAt}</p>
										</div>
										<div>
											<h3 className="text-sm font-medium text-slate-500">
												Vendor
											</h3>
											<p className="mt-1">{expense.vendor}</p>
										</div>

										<div>
											<h3 className="text-sm font-medium text-slate-500">
												Amount
											</h3>
											<p className="mt-1 text-lg font-semibold">
												${expense.amount.toFixed(2)}
											</p>
										</div>
										<div>
											<h3 className="text-sm font-medium text-slate-500">
												Region
											</h3>
											<p className="mt-1">{expense.region}</p>
										</div>

										<div>
											<h3 className="text-sm font-medium text-slate-500">
												Status
											</h3>
											<p className="mt-1">
												<StatusBadge status={expense.status} />
											</p>
										</div>
									</div>
								</CardContent>
							</Card>

							{permissions.canViewApprover && (
								<Card>
									<CardHeader className="pb-3">
										<CardTitle>Approval Information</CardTitle>
									</CardHeader>
									<CardContent>
										<div className="grid grid-cols-2 gap-4">
											<div>
												<h3 className="text-sm font-medium text-slate-500">
													Submitted By
												</h3>
												<p className="mt-1">{expense.owner.name}</p>
											</div>
											<div>
												<h3 className="text-sm font-medium text-slate-500">
													Submitted Date
												</h3>
												<p className="mt-1">{expense.createdAt}</p>
											</div>
											<div>
												<h3 className="text-sm font-medium text-slate-500">
													Approved By
												</h3>
												<p className="mt-1">{expense.approvedBy?.name}</p>
											</div>
											<div>
												<h3 className="text-sm font-medium text-slate-500">
													Approved Date
												</h3>
												<p className="mt-1">{expense.createdAt}</p>
											</div>
											<div className="col-span-2">
												<h3 className="text-sm font-medium text-slate-500">
													Notes
												</h3>
												<p className="mt-1">...</p>
											</div>
										</div>
									</CardContent>
								</Card>
							)}
						</div>

						<div className="flex flex-col gap-6">
							<Card>
								<CardHeader className="pb-3">
									<CardTitle className="flex items-center gap-2">
										<CheckCheckIcon className="h-5 w-5" />
										Action
									</CardTitle>
								</CardHeader>
								<CardContent>
									<div className="flex flex-col gap-6">
										{permissions.canApprove && (
											<div className="flex w-full gap-6">
												<Button
													variant="outline"
													className="flex flex-1 items-center gap-2 bg-green-600 text-white"
													onClick={() => {
														approveMutation({
															action: "approve",
														});
													}}
												>
													{isPending ? (
														<LoaderIcon />
													) : (
														<>
															<Check className="h-5 w-5" />
															Approve
														</>
													)}
												</Button>
												<Button
													variant="outline"
													className="flex flex-1 items-center gap-2 bg-red-600 text-white"
													onClick={() => {
														approveMutation({
															action: "reject",
														});
													}}
												>
													{isPending ? (
														<LoaderIcon />
													) : (
														<>
															<X className="h-5 w-5" />
															Reject
														</>
													)}
												</Button>
											</div>
										)}
										<div className="flex w-full gap-6">
											<Button
												variant="outline"
												disabled={!permissions.canEdit}
												className="flex flex-1 items-center gap-2"
											>
												<Edit className="h-5 w-5" />
												Edit
											</Button>
											<Button
												variant="destructive"
												disabled={!permissions.canDelete}
												className="flex flex-1 items-center gap-2"
												onClick={() => {
													deleteExpense();
												}}
											>
												{isDeleting ? (
													<LoaderIcon />
												) : (
													<>
														<Trash className="h-5 w-5" />
														Delete
													</>
												)}
											</Button>
										</div>
									</div>
								</CardContent>
							</Card>
							<Card>
								<CardHeader className="pb-3">
									<CardTitle className="flex items-center gap-2">
										<Receipt className="h-5 w-5" />
										Receipt
									</CardTitle>
								</CardHeader>
								<CardContent>
									<div className="overflow-hidden rounded-md border border-slate-200 h-[100px] bg-slate-200">
										{/* <img
                      src={"/placeholder.svg"}
                      alt="Receipt"
                      width={400}
                      height={600}
                      className="w-full object-cover"
                    /> */}
									</div>
									<div className="mt-4 flex justify-center">
										<Button
											variant="outline"
											className="w-full flex items-center gap-2"
										>
											<Download className="h-4 w-4" />
											Download Receipt
										</Button>
									</div>
								</CardContent>
							</Card>
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}
