"use client";

import type { ExpenseUpdateRequest } from "@cerbos-hub-demo/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, LoaderIcon, Upload } from "lucide-react";
import { useEffect, useState } from "react";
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
import { useEditExpenseMutation } from "../queries/editExpenseMutation";
import { useGetExpenseQuery } from "../queries/getExpenseQuery";

// Define the form schema with Zod
const formSchema = z.object({
	amount: z
		.string()
		.refine((val) => !Number.isNaN(Number(val)) && Number(val) > 0, {
			message: "Amount must be a valid positive number.",
		}),
	createdAt: z.string({
		required_error: "Please select a date.",
	}),
	vendor: z.string().min(2),
});

export function EditExpenseForm({ id }: { id: string }) {
	const navigate = useNavigate();
	const { data: expenseData, isLoading } = useGetExpenseQuery({ id });

	const { mutateAsync, isPending } = useEditExpenseMutation({
		id,
		onError: () => {},
		onSuccess: (expense) => {
			navigate(`/expenses/${expense.id}`);
		},
	});
	const [file, setFile] = useState<File | null>(null);

	// Initialize React Hook Form
	const form = useForm<z.infer<typeof formSchema>>({
		resolver: zodResolver(formSchema),
		defaultValues: {
			amount: "",
			createdAt: "",
			vendor: "",
		},
	});

	const expenseDetails = expenseData?.expense;
	const {
		reset,
		formState: { isDirty },
	} = form;

	useEffect(() => {
		if (!expenseDetails || isDirty) {
			return;
		}

		reset({
			amount: expenseDetails.amount.toString(),
			createdAt: expenseDetails.createdAt.split("T")[0] || "",
			vendor: expenseDetails.vendor,
		});
	}, [expenseDetails, isDirty, reset]);

	async function onSubmit(values: z.infer<typeof formSchema>) {
		if (!expenseDetails) {
			return;
		}

		const payload: ExpenseUpdateRequest = {};
		if (values.vendor !== expenseDetails.vendor) {
			payload.vendor = values.vendor;
		}

		const parsedAmount = Number(values.amount);
		if (parsedAmount !== expenseDetails.amount) {
			payload.amount = parsedAmount;
		}

		if (Object.keys(payload).length === 0) {
			return;
		}

		if (expenseDetails.region) {
			payload.region = expenseDetails.region;
		}

		await mutateAsync(payload);
	}

	if (isLoading) {
		return (
			<div className="fixed inset-0 flex items-center justify-center bg-white">
				<div className="text-lg font-semibold">Loading...</div>
			</div>
		);
	}

	if (!expenseDetails) {
		return (
			<div className="flex flex-col items-center justify-center p-8">
				<h2 className="text-xl font-semibold">Expense not found</h2>
				<Link to={href(`/expenses`)} className="mt-4">
					<Button variant="outline">Back to Expenses</Button>
				</Link>
			</div>
		);
	}

	return (
		<div className="flex flex-col h-full">
			<div className="border-b border-slate-200 p-4">
				<div className="flex items-center gap-3">
					<Link to={href(`/expenses/:id`, { id })}>
						<Button variant="ghost" size="icon" className="h-8 w-8">
							<ArrowLeft className="h-4 w-4" />
						</Button>
					</Link>
					<h1 className="text-2xl font-semibold text-slate-800">
						Edit Expense
					</h1>
				</div>
			</div>
			<div className="flex-1 overflow-auto p-4">
				<div className="max-w-4xl mx-auto">
					<Form {...form}>
						<form onSubmit={form.handleSubmit(onSubmit)} className="p-4">
							<div className="grid grid-cols-1 md:grid-cols-3 gap-6">
								<div className="md:col-span-2 space-y-6">
									<Card>
										<CardHeader className="pb-3">
											<CardTitle>Basic Information</CardTitle>
											<CardDescription>
												Update the expense details
											</CardDescription>
										</CardHeader>
										<CardContent>
											<div className="space-y-4">
												<FormField
													control={form.control}
													name="vendor"
													render={({ field }) => (
														<FormItem>
															<FormLabel>Vendor</FormLabel>
															<FormControl>
																<Input
																	placeholder="Enter vendor name"
																	{...field}
																/>
															</FormControl>
															<FormDescription>
																The name of the business where the expense
																occurred.
															</FormDescription>
															<FormMessage />
														</FormItem>
													)}
												/>

												<FormField
													control={form.control}
													name="createdAt"
													render={({ field }) => (
														<FormItem>
															<FormLabel>Date *</FormLabel>
															<FormControl>
																<Input type="date" {...field} />
															</FormControl>
															<FormDescription>
																The date when the expense occurred.
															</FormDescription>
															<FormMessage />
														</FormItem>
													)}
												/>
											</div>

											<div className="space-y-4">
												<FormField
													control={form.control}
													name="amount"
													render={({ field }) => (
														<FormItem>
															<FormLabel>Amount *</FormLabel>
															<FormControl>
																<div className="relative">
																	<div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
																		<span className="text-gray-500">$</span>
																	</div>
																	<Input
																		className="pl-7"
																		placeholder="0.00"
																		{...field}
																	/>
																</div>
															</FormControl>
															<FormDescription>
																Enter the total amount of the expense.
															</FormDescription>
															<FormMessage />
														</FormItem>
													)}
												/>

												{/* <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Notes</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Enter any additional notes"
                        rows={3}
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      Any additional information about this expense.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              /> */}
											</div>
										</CardContent>
									</Card>

									<div className="mt-6">
										<FormLabel>Receipt</FormLabel>
										<div className="mt-1 flex justify-center rounded-md border-2 border-dashed border-gray-300 px-6 pt-5 pb-6">
											<div className="space-y-1 text-center">
												<Upload className="mx-auto h-12 w-12 text-gray-400" />
												<div className="flex text-sm text-gray-600">
													<label
														htmlFor="file-upload"
														className="relative cursor-pointer rounded-md bg-white font-medium text-blue-600 focus-within:outline-none focus-within:ring-2 focus-within:ring-blue-500 focus-within:ring-offset-2 hover:text-blue-500"
													>
														<span>Upload a file</span>
														<input
															id="file-upload"
															name="file-upload"
															type="file"
															className="sr-only"
															onChange={(e) =>
																setFile(e.target.files?.[0] || null)
															}
														/>
													</label>
													<p className="pl-1">or drag and drop</p>
												</div>
												<p className="text-xs text-gray-500">
													PNG, JPG, GIF up to 10MB
												</p>
												{file && (
													<p className="text-sm text-gray-600">
														Selected file: {file.name}
													</p>
												)}
											</div>
										</div>
									</div>

									<div className="mt-6 flex justify-end gap-2">
										<Button
											variant="outline"
											type="button"
											onClick={() => navigate(`/expenses/${id}`)}
										>
											Cancel
										</Button>
										<Button type="submit" disabled={isPending}>
											{isPending ? (
												<LoaderIcon className="h-4 w-4 animate-spin" />
											) : (
												"Save Changes"
											)}
										</Button>
									</div>
								</div>
							</div>
						</form>
					</Form>
				</div>
			</div>
		</div>
	);
}
