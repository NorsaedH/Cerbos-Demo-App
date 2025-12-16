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
import { useEditClaimMutation } from "../queries/editClaimMutation";
import { useGetClaimQuery } from "../queries/getClaimQuery";

// Define the form schema with Zod
const formSchema = z.object({
	amount: z
		.string()
		.refine((val) => !Number.isNaN(Number(val)) && Number(val) > 0, {
			message: "Amount must be a valid positive number.",
		}),
	claimType: z.string().min(1, "Please select a claim type."),
	incidentDate: z.string({
		required_error: "Please select an incident date.",
	}),
});

export function EditClaimForm({ id }: { id: string }) {
	const { principal } = useProfile();
	const navigate = useNavigate();
	const { data, isLoading } = useGetClaimQuery({ id });
	const [file, setFile] = useState<File | null>(null);

	const { mutate, isPending } = useEditClaimMutation({
		id,
		onError: () => {},
		onSuccess: (claim) => {
			navigate(`/claims/${claim.id}`);
		},
	});

	// Initialize React Hook Form
	const form = useForm<z.infer<typeof formSchema>>({
		resolver: zodResolver(formSchema),
		defaultValues: {
			amount: "",
			claimType: "",
			incidentDate: "",
		},
	});

	// Update form when data loads
	if (data && !form.getValues().amount) {
		form.reset({
			amount: data.claim.amount.toString(),
			claimType: data.claim.claimType,
			incidentDate: data.claim.incidentDate,
		});
	}

	function onSubmit(values: z.infer<typeof formSchema>) {
		mutate({
			claimType: values.claimType,
			region: principal.attr.region,
			amount: Number(values.amount),
			incidentDate: values.incidentDate,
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
				<h2 className="text-xl font-semibold">Claim not found</h2>
				<Link to={href(`/claims`)} className="mt-4">
					<Button variant="outline">Back to Claims</Button>
				</Link>
			</div>
		);
	}

	return (
		<div className="flex flex-col h-full">
			<div className="border-b border-slate-200 p-4">
				<div className="flex items-center gap-3">
					<Link to={href(`/claims/:id`, { id: data.claim.id })}>
						<Button variant="ghost" size="icon" className="h-8 w-8">
							<ArrowLeft className="h-4 w-4" />
						</Button>
					</Link>
					<h1 className="text-2xl font-semibold text-slate-800">Edit Claim</h1>
				</div>
			</div>
			<div className="flex-1 overflow-auto p-4">
				<div className="max-w-4xl mx-auto">
					<Form {...form}>
						<form onSubmit={form.handleSubmit(onSubmit)} className="p-4">
							<div className=" space-y-6">
								<Card>
									<CardHeader className="pb-3">
										<CardTitle>Claim Information</CardTitle>
										<CardDescription>Edit the claim details</CardDescription>
									</CardHeader>
									<CardContent>
										<div className="space-y-4">
											<FormField
												control={form.control}
												name="claimType"
												render={({ field }) => (
													<FormItem>
														<FormLabel>Claim Type</FormLabel>
														<Select
															onValueChange={field.onChange}
															defaultValue={field.value}
														>
															<FormControl>
																<SelectTrigger>
																	<SelectValue placeholder="Select claim type" />
																</SelectTrigger>
															</FormControl>
															<SelectContent>
																<SelectItem value="Auto Accident">
																	Auto Accident
																</SelectItem>
																<SelectItem value="Property Damage">
																	Property Damage
																</SelectItem>
																<SelectItem value="Medical">Medical</SelectItem>
																<SelectItem value="Theft">Theft</SelectItem>
																<SelectItem value="Water Damage">
																	Water Damage
																</SelectItem>
																<SelectItem value="Fire Damage">
																	Fire Damage
																</SelectItem>
															</SelectContent>
														</Select>
														<FormDescription>
															The type of claim you are filing.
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
															Enter the total amount of the claim.
														</FormDescription>
														<FormMessage />
													</FormItem>
												)}
											/>

											<FormField
												control={form.control}
												name="incidentDate"
												render={({ field }) => (
													<FormItem>
														<FormLabel>Incident Date *</FormLabel>
														<FormControl>
															<Input
																type="date"
																placeholder="Select date"
																{...field}
															/>
														</FormControl>
														<FormDescription>
															When did the incident occur?
														</FormDescription>
														<FormMessage />
													</FormItem>
												)}
											/>
										</div>
									</CardContent>
								</Card>

								<div className="mt-6">
									<FormLabel>Supporting Evidence</FormLabel>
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
												PNG, JPG, GIF, PDF up to 10MB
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
										onClick={() => navigate(`/claims/${id}`)}
									>
										Cancel
									</Button>
									<Button type="submit" disabled={isPending}>
										{isPending ? <LoaderIcon /> : "Update Claim"}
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
