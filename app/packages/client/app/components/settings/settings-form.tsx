"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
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
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

const profileFormSchema = z.object({
	name: z.string().min(2, {
		message: "Name must be at least 2 characters.",
	}),
	email: z.string().email({
		message: "Please enter a valid email address.",
	}),
	bio: z.string().optional(),
});

const notificationsFormSchema = z.object({
	emailNotifications: z.boolean().default(true),
	pushNotifications: z.boolean().default(false),
});

const preferencesFormSchema = z.object({
	currency: z.string({
		required_error: "Please select a currency.",
	}),
	dateFormat: z.string({
		required_error: "Please select a date format.",
	}),
});

type ProfileFormValues = z.infer<typeof profileFormSchema>;
type NotificationsFormValues = z.infer<typeof notificationsFormSchema>;
type PreferencesFormValues = z.infer<typeof preferencesFormSchema>;

export function SettingsForm() {
	const profileForm = useForm<ProfileFormValues>({
		resolver: zodResolver(profileFormSchema),
		defaultValues: {
			name: "John Doe",
			email: "john.doe@example.com",
			bio: "Finance Manager at Acme Inc.",
		},
	});

	const notificationsForm = useForm<NotificationsFormValues>({
		resolver: zodResolver(notificationsFormSchema),
		defaultValues: {
			emailNotifications: true,
			pushNotifications: false,
		},
	});

	const preferencesForm = useForm<PreferencesFormValues>({
		resolver: zodResolver(preferencesFormSchema),
		defaultValues: {
			currency: "usd",
			dateFormat: "mm/dd/yyyy",
		},
	});

	function onProfileSubmit(data: ProfileFormValues) {
		// In a real app, you would update the user's profile
		console.log(data);
	}

	function onNotificationsSubmit(data: NotificationsFormValues) {
		// In a real app, you would update the user's notification settings
		console.log(data);
	}

	function onPreferencesSubmit(data: PreferencesFormValues) {
		// In a real app, you would update the user's preferences
		console.log(data);
	}

	return (
		<Tabs defaultValue="profile" className="w-full">
			<TabsList className="grid w-full grid-cols-3">
				<TabsTrigger value="profile">Profile</TabsTrigger>
				<TabsTrigger value="notifications">Notifications</TabsTrigger>
				<TabsTrigger value="preferences">Preferences</TabsTrigger>
			</TabsList>

			<TabsContent value="profile">
				<Card>
					<CardHeader>
						<CardTitle>Profile</CardTitle>
						<CardDescription>Manage your profile information.</CardDescription>
					</CardHeader>
					<CardContent className="space-y-6">
						<Form {...profileForm}>
							<form
								onSubmit={profileForm.handleSubmit(onProfileSubmit)}
								className="space-y-8"
							>
								<FormField
									control={profileForm.control}
									name="name"
									render={({ field }) => (
										<FormItem>
											<FormLabel>Name</FormLabel>
											<FormControl>
												<Input placeholder="Your name" {...field} />
											</FormControl>
											<FormDescription>
												This is your public display name.
											</FormDescription>
											<FormMessage />
										</FormItem>
									)}
								/>
								<FormField
									control={profileForm.control}
									name="email"
									render={({ field }) => (
										<FormItem>
											<FormLabel>Email</FormLabel>
											<FormControl>
												<Input placeholder="Your email" {...field} />
											</FormControl>
											<FormDescription>
												This is the email address you use to log in.
											</FormDescription>
											<FormMessage />
										</FormItem>
									)}
								/>
								<FormField
									control={profileForm.control}
									name="bio"
									render={({ field }) => (
										<FormItem>
											<FormLabel>Bio</FormLabel>
											<FormControl>
												<Textarea
													placeholder="Tell us a little bit about yourself"
													className="resize-none"
													{...field}
												/>
											</FormControl>
											<FormDescription>
												This will be displayed on your profile.
											</FormDescription>
											<FormMessage />
										</FormItem>
									)}
								/>
								<Button type="submit">Update profile</Button>
							</form>
						</Form>
					</CardContent>
				</Card>
			</TabsContent>

			<TabsContent value="notifications">
				<Card>
					<CardHeader>
						<CardTitle>Notifications</CardTitle>
						<CardDescription>
							Manage how you receive notifications.
						</CardDescription>
					</CardHeader>
					<CardContent className="space-y-6">
						<Form {...notificationsForm}>
							<form
								onSubmit={notificationsForm.handleSubmit(onNotificationsSubmit)}
								className="space-y-8"
							>
								<FormField
									control={notificationsForm.control}
									name="emailNotifications"
									render={({ field }) => (
										<FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
											<div className="space-y-0.5">
												<FormLabel className="text-base">
													Email Notifications
												</FormLabel>
												<FormDescription>
													Receive email notifications when your expenses are
													approved or rejected.
												</FormDescription>
											</div>
											<FormControl>
												<Switch
													checked={field.value}
													onCheckedChange={field.onChange}
												/>
											</FormControl>
										</FormItem>
									)}
								/>
								<FormField
									control={notificationsForm.control}
									name="pushNotifications"
									render={({ field }) => (
										<FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
											<div className="space-y-0.5">
												<FormLabel className="text-base">
													Push Notifications
												</FormLabel>
												<FormDescription>
													Receive push notifications on your mobile device.
												</FormDescription>
											</div>
											<FormControl>
												<Switch
													checked={field.value}
													onCheckedChange={field.onChange}
												/>
											</FormControl>
										</FormItem>
									)}
								/>
								<Button type="submit">Save notification settings</Button>
							</form>
						</Form>
					</CardContent>
				</Card>
			</TabsContent>

			<TabsContent value="preferences">
				<Card>
					<CardHeader>
						<CardTitle>Preferences</CardTitle>
						<CardDescription>
							Manage your application preferences.
						</CardDescription>
					</CardHeader>
					<CardContent className="space-y-6">
						<Form {...preferencesForm}>
							<form
								onSubmit={preferencesForm.handleSubmit(onPreferencesSubmit)}
								className="space-y-8"
							>
								<FormField
									control={preferencesForm.control}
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
														<SelectValue placeholder="Select a currency" />
													</SelectTrigger>
												</FormControl>
												<SelectContent>
													<SelectItem value="usd">USD ($)</SelectItem>
													<SelectItem value="eur">EUR (€)</SelectItem>
													<SelectItem value="gbp">GBP (£)</SelectItem>
													<SelectItem value="jpy">JPY (¥)</SelectItem>
													<SelectItem value="cad">CAD ($)</SelectItem>
												</SelectContent>
											</Select>
											<FormDescription>
												This is the currency used for all expenses.
											</FormDescription>
											<FormMessage />
										</FormItem>
									)}
								/>
								<FormField
									control={preferencesForm.control}
									name="dateFormat"
									render={({ field }) => (
										<FormItem>
											<FormLabel>Date Format</FormLabel>
											<Select
												onValueChange={field.onChange}
												defaultValue={field.value}
											>
												<FormControl>
													<SelectTrigger>
														<SelectValue placeholder="Select a date format" />
													</SelectTrigger>
												</FormControl>
												<SelectContent>
													<SelectItem value="mm/dd/yyyy">MM/DD/YYYY</SelectItem>
													<SelectItem value="dd/mm/yyyy">DD/MM/YYYY</SelectItem>
													<SelectItem value="yyyy-mm-dd">YYYY-MM-DD</SelectItem>
												</SelectContent>
											</Select>
											<FormDescription>
												This is how dates will be displayed throughout the
												application.
											</FormDescription>
											<FormMessage />
										</FormItem>
									)}
								/>
								<Button type="submit">Save preferences</Button>
							</form>
						</Form>
					</CardContent>
				</Card>
			</TabsContent>
		</Tabs>
	);
}
