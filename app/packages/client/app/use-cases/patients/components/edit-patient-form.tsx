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
import { useEditPatientMutation } from "../queries/editPatientMutation";
import { useGetPatientQuery } from "../queries/getPatientQuery";

// Define the form schema with Zod
const formSchema = z.object({
	patientName: z.string().min(2, "Patient name must be at least 2 characters."),
	patientId: z.string().min(1, "Patient ID is required."),
	dateOfBirth: z.string({
		required_error: "Please select a date of birth.",
	}),
	gender: z.string().min(1, "Please select a gender."),
	phoneNumber: z.string().min(1, "Phone number is required."),
	email: z.string().email("Invalid email address."),
	address: z.string().min(1, "Address is required."),
	assignedDoctor: z.string().min(1, "Assigned doctor is required."),
	hospital: z.string().min(1, "Hospital is required."),
	medicalCondition: z.string().min(1, "Medical condition is required."),
	admissionDate: z.string({
		required_error: "Please select an admission date.",
	}),
});

export function EditPatientForm({ id }: { id: string }) {
	const { principal } = useProfile();
	const navigate = useNavigate();
	const { data, isLoading } = useGetPatientQuery({ id });
	const [file, setFile] = useState<File | null>(null);

	const { mutate, isPending } = useEditPatientMutation({
		id,
		onError: () => {},
		onSuccess: (patient) => {
			navigate(`/patients/${patient.id}`);
		},
	});

	// Initialize React Hook Form
	const form = useForm<z.infer<typeof formSchema>>({
		resolver: zodResolver(formSchema),
		defaultValues: {
			patientName: "",
			patientId: "",
			dateOfBirth: "",
			gender: "",
			phoneNumber: "",
			email: "",
			address: "",
			assignedDoctor: "",
			hospital: "",
			medicalCondition: "",
			admissionDate: "",
		},
	});

	// Update form when data loads
	if (data && !form.getValues().patientName) {
		form.reset({
			patientName: data.patient.patientName,
			patientId: data.patient.patientId,
			dateOfBirth: data.patient.dateOfBirth,
			gender: data.patient.gender,
			phoneNumber: data.patient.phoneNumber,
			email: data.patient.email,
			address: data.patient.address,
			assignedDoctor: data.patient.assignedDoctor,
			hospital: data.patient.hospital,
			medicalCondition: data.patient.medicalCondition,
			admissionDate: data.patient.admissionDate || "",
		});
	}

	function onSubmit(values: z.infer<typeof formSchema>) {
		mutate({
			patientName: values.patientName,
			patientId: values.patientId,
			dateOfBirth: values.dateOfBirth,
			gender: values.gender as "Male" | "Female" | "Other",
			phoneNumber: values.phoneNumber,
			email: values.email,
			address: values.address,
			assignedDoctor: values.assignedDoctor,
			hospital: values.hospital,
			medicalCondition: values.medicalCondition,
			admissionDate: values.admissionDate,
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
				<h2 className="text-xl font-semibold">Patient not found</h2>
				<Link to={href(`/patients`)} className="mt-4">
					<Button variant="outline">Back to Patients</Button>
				</Link>
			</div>
		);
	}

	return (
		<div className="flex flex-col h-full">
			<div className="border-b border-slate-200 p-4">
				<div className="flex items-center gap-3">
					<Link to={href(`/patients/:id`, { id })}>
						<Button variant="ghost" size="icon" className="h-8 w-8">
							<ArrowLeft className="h-4 w-4" />
						</Button>
					</Link>
					<h1 className="text-2xl font-semibold text-slate-800">
						Edit Patient Record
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
										<CardTitle>Patient Information</CardTitle>
										<CardDescription>Basic patient details</CardDescription>
									</CardHeader>
									<CardContent>
										<div className="grid grid-cols-2 gap-4">
											<FormField
												control={form.control}
												name="patientName"
												render={({ field }) => (
													<FormItem>
														<FormLabel>Patient Name</FormLabel>
														<FormControl>
															<Input
																placeholder="Enter patient name"
																{...field}
															/>
														</FormControl>
														<FormMessage />
													</FormItem>
												)}
											/>

											<FormField
												control={form.control}
												name="patientId"
												render={({ field }) => (
													<FormItem>
														<FormLabel>Patient ID</FormLabel>
														<FormControl>
															<Input
																placeholder="Enter patient ID"
																{...field}
															/>
														</FormControl>
														<FormMessage />
													</FormItem>
												)}
											/>

											<FormField
												control={form.control}
												name="dateOfBirth"
												render={({ field }) => (
													<FormItem>
														<FormLabel>Date of Birth</FormLabel>
														<FormControl>
															<Input type="date" {...field} />
														</FormControl>
														<FormMessage />
													</FormItem>
												)}
											/>

											<FormField
												control={form.control}
												name="gender"
												render={({ field }) => (
													<FormItem>
														<FormLabel>Gender</FormLabel>
														<Select
															onValueChange={field.onChange}
															defaultValue={field.value}
														>
															<FormControl>
																<SelectTrigger>
																	<SelectValue placeholder="Select gender" />
																</SelectTrigger>
															</FormControl>
															<SelectContent>
																<SelectItem value="Male">Male</SelectItem>
																<SelectItem value="Female">Female</SelectItem>
																<SelectItem value="Other">Other</SelectItem>
															</SelectContent>
														</Select>
														<FormMessage />
													</FormItem>
												)}
											/>

											<FormField
												control={form.control}
												name="phoneNumber"
												render={({ field }) => (
													<FormItem>
														<FormLabel>Phone Number</FormLabel>
														<FormControl>
															<Input
																placeholder="Enter phone number"
																{...field}
															/>
														</FormControl>
														<FormMessage />
													</FormItem>
												)}
											/>

											<FormField
												control={form.control}
												name="email"
												render={({ field }) => (
													<FormItem>
														<FormLabel>Email</FormLabel>
														<FormControl>
															<Input
																type="email"
																placeholder="Enter email address"
																{...field}
															/>
														</FormControl>
														<FormMessage />
													</FormItem>
												)}
											/>

											<FormField
												control={form.control}
												name="address"
												render={({ field }) => (
													<FormItem className="col-span-2">
														<FormLabel>Address</FormLabel>
														<FormControl>
															<Textarea
																placeholder="Enter patient address"
																{...field}
															/>
														</FormControl>
														<FormMessage />
													</FormItem>
												)}
											/>
										</div>
									</CardContent>
								</Card>

								<Card>
									<CardHeader className="pb-3">
										<CardTitle>Medical Information</CardTitle>
										<CardDescription>
											Treatment and care details
										</CardDescription>
									</CardHeader>
									<CardContent>
										<div className="grid grid-cols-2 gap-4">
											<FormField
												control={form.control}
												name="assignedDoctor"
												render={({ field }) => (
													<FormItem>
														<FormLabel>Assigned Doctor</FormLabel>
														<FormControl>
															<Input
																placeholder="Enter assigned doctor"
																{...field}
															/>
														</FormControl>
														<FormMessage />
													</FormItem>
												)}
											/>

											<FormField
												control={form.control}
												name="hospital"
												render={({ field }) => (
													<FormItem>
														<FormLabel>Hospital</FormLabel>
														<FormControl>
															<Input
																placeholder="Enter hospital name"
																{...field}
															/>
														</FormControl>
														<FormMessage />
													</FormItem>
												)}
											/>

											<FormField
												control={form.control}
												name="medicalCondition"
												render={({ field }) => (
													<FormItem>
														<FormLabel>Medical Condition</FormLabel>
														<FormControl>
															<Input
																placeholder="Enter medical condition"
																{...field}
															/>
														</FormControl>
														<FormMessage />
													</FormItem>
												)}
											/>

											<FormField
												control={form.control}
												name="admissionDate"
												render={({ field }) => (
													<FormItem>
														<FormLabel>Admission Date</FormLabel>
														<FormControl>
															<Input type="date" {...field} />
														</FormControl>
														<FormMessage />
													</FormItem>
												)}
											/>
										</div>
									</CardContent>
								</Card>

								<div className="mt-6">
									<FormLabel>Medical Records</FormLabel>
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
										onClick={() => navigate(`/patients/${id}`)}
									>
										Cancel
									</Button>
									<Button type="submit" disabled={isPending}>
										{isPending ? <LoaderIcon /> : "Update Patient"}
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
