"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, LoaderIcon, Upload } from "lucide-react";
import { useState } from "react";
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
import { useProfile } from "@/context/ProfileContext";
import { useEditLoanMutation } from "../queries/editLoanMutation";
import { useGetLoanQuery } from "../queries/getLoanQuery";

// Define the form schema with Zod
const formSchema = z.object({
	amount: z
		.string()
		.refine((val) => !Number.isNaN(Number(val)) && Number(val) > 0, {
			message: "Amount must be a valid positive number.",
		}),
	loanType: z.string().min(1, "Please select a loan type."),
	interestRate: z
		.string()
		.refine((val) => !Number.isNaN(Number(val)) && Number(val) > 0, {
			message: "Interest rate must be a valid positive number.",
		}),
	term: z
		.string()
		.refine((val) => !Number.isNaN(Number(val)) && Number(val) > 0, {
			message: "Term must be a valid positive number.",
		}),
});

export function EditLoanForm({ id }: { id: string }) {
	const { principal } = useProfile();
	const navigate = useNavigate();
	const { data, isLoading } = useGetLoanQuery({ id });
	const [file, setFile] = useState<File | null>(null);

	const { mutate, isPending } = useEditLoanMutation({
		id,
		onError: () => {},
		onSuccess: (loan) => {
			navigate(`/loans/${loan.id}`);
		},
	});

	// Initialize React Hook Form
	const form = useForm<z.infer<typeof formSchema>>({
		resolver: zodResolver(formSchema),
		defaultValues: {
			amount: "",
			loanType: "",
			interestRate: "",
			term: "",
		},
	});

	// Update form when data loads
	if (data && !form.getValues().amount) {
		form.reset({
			amount: data.loan.amount.toString(),
			loanType: data.loan.loanType,
			interestRate: data.loan.interestRate.toString(),
			term: data.loan.term.toString(),
		});
	}

	function onSubmit(values: z.infer<typeof formSchema>) {
		mutate({
			loanType: values.loanType,
			region: principal.attr.region,
			amount: Number(values.amount),
			interestRate: Number(values.interestRate),
			term: Number(values.term),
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
				<h2 className="text-xl font-semibold">Loan not found</h2>
				<Link to={href(`/loans`)} className="mt-4">
					<Button variant="outline">Back to Loans</Button>
				</Link>
			</div>
		);
	}

	return (
		<div className="flex flex-col h-full">
			<div className="border-b border-slate-200 p-4">
				<div className="flex items-center gap-3">
					<Link to={href(`/loans/:id`, { id })}>
						<Button variant="ghost" size="icon" className="h-8 w-8">
							<ArrowLeft className="h-4 w-4" />
						</Button>
					</Link>
					<h1 className="text-2xl font-semibold text-slate-800">
						Edit Loan Application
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
										<CardTitle>Loan Information</CardTitle>
										<CardDescription>
											Edit the loan application details
										</CardDescription>
									</CardHeader>
									<CardContent>
										<div className="space-y-4">
											<FormField
												control={form.control}
												name="loanType"
												render={({ field }) => (
													<FormItem>
														<FormLabel>Loan Type</FormLabel>
														<Select
															onValueChange={field.onChange}
															defaultValue={field.value}
														>
															<FormControl>
																<SelectTrigger>
																	<SelectValue placeholder="Select loan type" />
																</SelectTrigger>
															</FormControl>
															<SelectContent>
																<SelectItem value="Personal Loan">
																	Personal Loan
																</SelectItem>
																<SelectItem value="Auto Loan">
																	Auto Loan
																</SelectItem>
																<SelectItem value="Mortgage">
																	Mortgage
																</SelectItem>
																<SelectItem value="Business Loan">
																	Business Loan
																</SelectItem>
																<SelectItem value="Student Loan">
																	Student Loan
																</SelectItem>
															</SelectContent>
														</Select>
														<FormDescription>
															The type of loan you are applying for.
														</FormDescription>
														<FormMessage />
													</FormItem>
												)}
											/>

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
															Enter the total amount of the loan.
														</FormDescription>
														<FormMessage />
													</FormItem>
												)}
											/>

											<FormField
												control={form.control}
												name="interestRate"
												render={({ field }) => (
													<FormItem>
														<FormLabel>Interest Rate *</FormLabel>
														<FormControl>
															<div className="relative">
																<Input
																	className="pr-7"
																	placeholder="0.00"
																	{...field}
																/>
																<div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
																	<span className="text-gray-500">%</span>
																</div>
															</div>
														</FormControl>
														<FormDescription>
															Enter the annual interest rate.
														</FormDescription>
														<FormMessage />
													</FormItem>
												)}
											/>

											<FormField
												control={form.control}
												name="term"
												render={({ field }) => (
													<FormItem>
														<FormLabel>Term *</FormLabel>
														<FormControl>
															<div className="relative">
																<Input
																	className="pr-16"
																	placeholder="36"
																	{...field}
																/>
																<div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
																	<span className="text-gray-500">months</span>
																</div>
															</div>
														</FormControl>
														<FormDescription>
															Enter the loan term in months.
														</FormDescription>
														<FormMessage />
													</FormItem>
												)}
											/>
										</div>
									</CardContent>
								</Card>

								<div className="mt-6">
									<FormLabel>Supporting Documents</FormLabel>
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
												PDF, DOC, DOCX up to 10MB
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
										onClick={() => navigate(`/loans/${id}`)}
									>
										Cancel
									</Button>
									<Button type="submit" disabled={isPending}>
										{isPending ? <LoaderIcon /> : "Update Application"}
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
