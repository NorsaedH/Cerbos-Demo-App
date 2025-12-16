"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, LoaderIcon } from "lucide-react";
import { useForm } from "react-hook-form";
import { href, Link, useNavigate } from "react-router";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import {
	Form,
	FormControl,
	FormDescription,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useProfile } from "@/context/ProfileContext";
import { useEditTransactionMutation } from "../queries/editTransactionMutation";
import { useGetTransactionQuery } from "../queries/getTransactionQuery";

// Define the form schema with Zod
const formSchema = z.object({
	transactionType: z.string().min(1, "Please select a transaction type."),
	amount: z
		.string()
		.refine((val) => !Number.isNaN(Number(val)) && Number(val) > 0, {
			message: "Amount must be a valid positive number.",
		}),
	currency: z.string().min(1, "Please select a currency."),
	description: z.string().min(1, "Description is required."),
	accountFrom: z.string(),
	accountTo: z.string(),
});

export function EditTransactionForm({ id }: { id: string }) {
	const { principal } = useProfile();
	const navigate = useNavigate();
	const { data, isLoading } = useGetTransactionQuery({ id });

	const { mutate, isPending } = useEditTransactionMutation({
		id,
		onError: () => {},
		onSuccess: (transaction) => {
			navigate(`/transactions/${transaction.id}`);
		},
	});

	// Initialize React Hook Form
	const form = useForm<z.infer<typeof formSchema>>({
		resolver: zodResolver(formSchema),
		defaultValues: {
			transactionType: "",
			amount: "",
			currency: "USD",
			description: "",
			accountFrom: "",
			accountTo: "",
		},
	});

	// Update form when data loads
	if (data && !form.getValues().amount) {
		form.reset({
			transactionType: data.transaction.transactionType,
			amount: data.transaction.amount.toString(),
			currency: data.transaction.currency,
			description: data.transaction.description,
			accountFrom: data.transaction.accountFrom || "",
			accountTo: data.transaction.accountTo || "",
		});
	}

	const selectedType = form.watch("transactionType");

	function onSubmit(values: z.infer<typeof formSchema>) {
		mutate({
			transactionType: values.transactionType as
				| "DEPOSIT"
				| "WITHDRAWAL"
				| "TRANSFER"
				| "PAYMENT",
			amount: Number(values.amount),
			currency: values.currency,
			description: values.description,
			accountFrom: values.accountFrom,
			accountTo: values.accountTo,
			region: principal.attr.region,
		});
	}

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
				<h2 className="text-xl font-semibold">Transaction not found</h2>
				<Link to={href(`/transactions`)} className="mt-4">
					<Button variant="outline">Back to Transactions</Button>
				</Link>
			</div>
		);
	}

	return (
		<div className="flex flex-col h-full">
			<div className="border-b border-slate-200 p-4">
				<div className="flex items-center gap-3">
					<Link to={href(`/transactions/:id`, { id })}>
						<Button variant="ghost" size="icon" className="h-8 w-8">
							<ArrowLeft className="h-4 w-4" />
						</Button>
					</Link>
					<h1 className="text-2xl font-semibold text-slate-800">
						Edit Transaction
					</h1>
				</div>
			</div>
			<div className="flex-1 overflow-auto p-4">
				<div className="max-w-4xl mx-auto">
					<Form {...form}>
						<form onSubmit={form.handleSubmit(onSubmit)} className="p-4">
							<div className=" space-y-6">
								<Card>
									<CardHeader className="pb-3">
										<CardTitle>Transaction Information</CardTitle>
										<CardDescription>
											Edit the transaction details
										</CardDescription>
									</CardHeader>
									<CardContent>
										<div className="space-y-4">
											<FormField
												control={form.control}
												name="transactionType"
												render={({ field }) => (
													<FormItem>
														<FormLabel>Transaction Type</FormLabel>
														<Select
															onValueChange={field.onChange}
															defaultValue={field.value}
														>
															<FormControl>
																<SelectTrigger>
																	<SelectValue placeholder="Select transaction type" />
																</SelectTrigger>
															</FormControl>
															<SelectContent>
																<SelectItem value="DEPOSIT">Deposit</SelectItem>
																<SelectItem value="WITHDRAWAL">
																	Withdrawal
																</SelectItem>
																<SelectItem value="TRANSFER">
																	Transfer
																</SelectItem>
																<SelectItem value="PAYMENT">Payment</SelectItem>
															</SelectContent>
														</Select>
														<FormDescription>
															The type of transaction you want to create.
														</FormDescription>
														<FormMessage />
													</FormItem>
												)}
											/>

											<div className="grid grid-cols-2 gap-4">
												<FormField
													control={form.control}
													name="amount"
													render={({ field }) => (
														<FormItem>
															<FormLabel>Amount *</FormLabel>
															<FormControl>
																<Input placeholder="0.00" {...field} />
															</FormControl>
															<FormDescription>
																Enter the transaction amount.
															</FormDescription>
															<FormMessage />
														</FormItem>
													)}
												/>

												<FormField
													control={form.control}
													name="currency"
													render={({ field }) => (
														<FormItem>
															<FormLabel>Currency</FormLabel>
															<Select
																onValueChange={field.onChange}
																defaultValue={field.value}
															>
																<FormControl>
																	<SelectTrigger>
																		<SelectValue placeholder="Select currency" />
																	</SelectTrigger>
																</FormControl>
																<SelectContent>
																	<SelectItem value="USD">USD</SelectItem>
																	<SelectItem value="EUR">EUR</SelectItem>
																	<SelectItem value="GBP">GBP</SelectItem>
																	<SelectItem value="JPY">JPY</SelectItem>
																</SelectContent>
															</Select>
															<FormMessage />
														</FormItem>
													)}
												/>
											</div>

											<FormField
												control={form.control}
												name="description"
												render={({ field }) => (
													<FormItem>
														<FormLabel>Description</FormLabel>
														<FormControl>
															<Textarea
																placeholder="Enter transaction description"
																{...field}
															/>
														</FormControl>
														<FormDescription>
															Brief description of the transaction.
														</FormDescription>
														<FormMessage />
													</FormItem>
												)}
											/>

											{(selectedType === "WITHDRAWAL" ||
												selectedType === "TRANSFER" ||
												selectedType === "PAYMENT") && (
												<FormField
													control={form.control}
													name="accountFrom"
													render={({ field }) => (
														<FormItem>
															<FormLabel>From Account</FormLabel>
															<FormControl>
																<Input
																	placeholder="Enter source account"
																	{...field}
																/>
															</FormControl>
															<FormDescription>
																The account to withdraw/transfer from.
															</FormDescription>
															<FormMessage />
														</FormItem>
													)}
												/>
											)}

											{(selectedType === "DEPOSIT" ||
												selectedType === "TRANSFER") && (
												<FormField
													control={form.control}
													name="accountTo"
													render={({ field }) => (
														<FormItem>
															<FormLabel>To Account</FormLabel>
															<FormControl>
																<Input
																	placeholder="Enter destination account"
																	{...field}
																/>
															</FormControl>
															<FormDescription>
																The account to deposit/transfer to.
															</FormDescription>
															<FormMessage />
														</FormItem>
													)}
												/>
											)}
										</div>
									</CardContent>
								</Card>

								<div className="mt-6 flex justify-end gap-2">
									<Button
										variant="outline"
										type="button"
										onClick={() => navigate(`/transactions/${id}`)}
									>
										Cancel
									</Button>
									<Button type="submit" disabled={isPending}>
										{isPending ? <LoaderIcon /> : "Update Transaction"}
									</Button>
								</div>
							</div>
						</form>
					</Form>
				</div>
			</div>
		</div>
	);
}
