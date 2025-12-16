import { LoaderIcon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { MultiSelect } from "@/components/multi-select";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { useOrganization } from "@/context/OrganizationContext";
import { useProfile } from "@/context/ProfileContext";
import { useUseCase } from "@/context/UseCaseContext";
import {
	type CerbosRoleList,
	type CreateRoleParams,
	type User,
	useAssignRolesMutation,
	useCreateRoleMutation,
	useGetCerbosResourceActions,
	useGetCerbosRoles,
	useGetUsers,
} from "@/queries/getCerbosPolicies";

// Types

type UserRowProps = {
	user: User;
	rolesList: { value: string; label: string }[];
	disabled?: boolean;
};

// Utility functions
const createPermissionsList = (roles: CerbosRoleList, scope: string) => {
	const rolesList: { value: string; label: string }[] = [];
	roles.systemRoles.forEach((role: { id: string; name: string }) => {
		rolesList.push({ value: role.id, label: `System: ${role.name}` });
	});
	roles.customRoles
		.filter((r) => r.name.startsWith(scope))
		.forEach((role: { id: string; name: string }) => {
			rolesList.push({ value: role.id, label: `Custom: ${role.name}` });
		});
	return rolesList;
};

// Map use cases to their relevant resources
const getUseCaseResources = (selectedUseCase: string) => {
	const useCaseResourceMap: Record<string, string[]> = {
		expenses: ["app::expense"],
		loans: ["app::loan"],
		patients: ["app::patient"],
		claims: ["app::claim"],
		transactions: ["app::transaction"],
	};

	// Always include common resources that apply to all use cases
	const commonResources = ["app::users", "app::entitlements"];

	return [...(useCaseResourceMap[selectedUseCase] || []), ...commonResources];
};

// Components
const UserRow = ({ user, rolesList, disabled }: UserRowProps) => {
	const { mutateAsync: assignRoles, isPending } = useAssignRolesMutation({
		onSuccess: () => {
			toast(`${user.username} roles have been updated`);
		},
		onError: () => {
			toast.error("Failed to update user roles");
		},
	});
	const [value, setValue] = useState(user.roles.map((role) => role.id));

	return (
		<TableRow>
			<TableCell className="w-1/5">{user.username}</TableCell>
			<TableCell>
				<MultiSelect
					disabled={disabled || isPending}
					animation={0}
					options={rolesList}
					onValueChange={(value) => {
						assignRoles({
							userId: user.id,
							roles: rolesList
								.filter((r) => value.includes(r.value))
								.map((r) => ({
									id: r.value,
									name: r.label.replace("System: ", "").replace("Custom: ", ""),
								})),
						}).then(() => {
							setValue(value);
						});
					}}
					defaultValue={value}
					placeholder="Select roles"
				/>
			</TableCell>
			<TableCell width={40}>{isPending && <LoaderIcon />}</TableCell>
		</TableRow>
	);
};

const UsersTable = () => {
	const { principal } = useProfile();
	const { organization } = useOrganization();
	const { data: users } = useGetUsers();
	const { data: roles } = useGetCerbosRoles();
	const [userRoleList, setUserRoleList] = useState<
		{ value: string; label: string }[]
	>([]);

	useEffect(() => {
		if (!roles) return;
		setUserRoleList(createPermissionsList(roles, organization.alias));
	}, [roles, organization.alias]);

	if (!users || !roles || !principal) return <LoaderIcon />;

	return (
		<Table>
			<TableHeader>
				<TableRow>
					<TableHead>Name</TableHead>
					<TableHead>Roles</TableHead>
				</TableRow>
			</TableHeader>
			<TableBody>
				{users.map((user) => (
					<UserRow
						key={user.id}
						user={user}
						rolesList={userRoleList}
						disabled={principal.id === user.id}
					/>
				))}
			</TableBody>
		</Table>
	);
};

interface HandlePermissionChangeProps {
	resource: string;
	action: string;
	checked: boolean;
	condition?: string | undefined;
}

const CreateRoleDialog = () => {
	const [open, isOpen] = useState(false);
	const { data: resourceActions } = useGetCerbosResourceActions();
	const { selectedUseCase } = useUseCase();
	const [formValue, setFormValue] = useState<CreateRoleParams>({
		parentRole: "ADMIN",
		role: "",
		permissions: {},
	});
	const { mutate: createRole, isPending } = useCreateRoleMutation({
		onSuccess: () => {
			toast(`${formValue.role} role has been created`);
			setFormValue({
				parentRole: "ADMIN",
				role: "",
				permissions: {},
			});
			isOpen(false);
		},
	});

	// Get relevant resources for the current use case
	const relevantResources = getUseCaseResources(selectedUseCase);

	const handlePermissionChange = useCallback(
		({ resource, action, checked, condition }: HandlePermissionChangeProps) => {
			setFormValue((prev: CreateRoleParams) => {
				const result: CreateRoleParams = {
					...prev,
				};

				const existingResource = result.permissions[resource];
				if (!existingResource) {
					result.permissions[resource] = {};
				}
				const existingAction = result.permissions[resource]?.[action];
				if (!existingAction) {
					// Ensure the resource object exists before setting an action on it
					if (!result.permissions[resource]) {
						result.permissions[resource] = {};
					}
					result.permissions[resource][action] = { allowed: false };
				}

				// Ensure the action object exists before setting properties on it
				if (!result.permissions[resource]?.[action]) {
					// Double check the resource object exists
					if (result.permissions[resource]) {
						result.permissions[resource][action] = { allowed: false };
					}
				}

				// Safely set properties on the action object
				if (result.permissions[resource]?.[action]) {
					result.permissions[resource][action].allowed = checked;
					if (condition) {
						result.permissions[resource][action].condition = condition;
					} else {
						delete result.permissions[resource][action].condition;
					}
				}

				if (!checked) {
					if (result.permissions[resource]) {
						delete result.permissions[resource][action];
						if (Object.keys(result.permissions[resource]).length === 0) {
							delete result.permissions[resource];
						}
					}
				}

				return result;
			});
		},
		[],
	);

	return (
		<Dialog open={open} onOpenChange={isOpen}>
			<DialogTrigger asChild>
				<Button size="sm" variant="default">
					Create new role
				</Button>
			</DialogTrigger>
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle>Create a role</DialogTitle>
					<DialogDescription>
						Assign which actions a role can perform
					</DialogDescription>
				</DialogHeader>
				{resourceActions && (
					<div className="flex flex-col gap-4">
						<Input
							placeholder="Enter role name"
							value={formValue.role}
							onChange={(e) =>
								setFormValue((prev) => ({ ...prev, role: e.target.value }))
							}
						/>
						<div className="flex flex-col gap-2">
							<div className="text-sm font-semibold">Permissions</div>
							{Object.entries(resourceActions)
								.filter(([resource]) => relevantResources.includes(resource))
								.map(([resource, actions]) => (
									<div key={resource} className="flex flex-col gap-2">
										<div className="text-sm font-semibold">{resource}</div>
										{actions.map((action) => {
											return (
												<PermissionRow
													action={action}
													resource={resource}
													key={action}
													checked={
														formValue.permissions[resource]?.[action]
															?.allowed || false
													}
													handlePermissionChange={(props) => {
														handlePermissionChange(props);
													}}
												/>
											);
										})}
									</div>
								))}
						</div>
						<DialogFooter>
							<Button
								size="sm"
								variant="default"
								onClick={() => createRole(formValue)}
								disabled={isPending}
							>
								{isPending ? (
									<>
										<LoaderIcon className="mr-2 h-4 w-4 animate-spin" />
										Creating...
									</>
								) : (
									"Create role"
								)}
							</Button>
						</DialogFooter>
					</div>
				)}
			</DialogContent>
		</Dialog>
	);
};

interface PermissionRowProps {
	action: string;
	resource: string;
	checked: boolean;
	condition?: string;
	handlePermissionChange: (props: HandlePermissionChangeProps) => void;
}

function PermissionRow({
	action,
	resource,
	checked,
	handlePermissionChange,
}: PermissionRowProps) {
	const [checkedState, setCheckedState] = useState(checked);
	const [condition, setCondition] = useState<string | null>(null);

	const [limitCondition, setLimitCondition] = useState<number | null>(null);
	const [regionCondition, setRegionCondition] = useState<string[] | null>([
		"EMEA",
		"NA",
		"APAC",
	]);

	return (
		<div>
			<div className="flex items-center gap-2">
				<Checkbox
					name={action}
					checked={checkedState}
					onCheckedChange={(checked) => {
						const newChecked = checked as boolean;
						setCheckedState(newChecked);
						handlePermissionChange({
							resource,
							action,
							checked: newChecked,
							condition: condition || undefined,
						});
					}}
				/>
				{action}
			</div>
			{checkedState && resource === "app::expense" && action === "approve" && (
				<div className="ml-6">
					<label
						htmlFor={`${resource}-${action}-limit`}
						className="text-sm font-semibold"
					>
						Amount limit
					</label>
					<Input
						id={`${resource}-${action}-limit`}
						placeholder="Max amount the role is allowed to approve"
						value={limitCondition || ""}
						onChange={(e) => {
							if (e.currentTarget.value === "") {
								setLimitCondition(null);
								setCondition(null);
								handlePermissionChange({
									resource,
									action,
									checked: checkedState,
									condition: undefined,
								});
							} else {
								const value = parseFloat(e.target.value);
								if (Number.isNaN(value)) {
									toast.error("Please enter a valid number");
									return;
								}
								if (value < 0) {
									toast.error("Amount limit cannot be negative");
									return;
								}
								setLimitCondition(value);
								const newCondition = `R.attr.amount <= ${value}`;
								setCondition(newCondition);
								handlePermissionChange({
									resource,
									action,
									checked: checkedState,
									condition: newCondition,
								});
							}
						}}
					/>
				</div>
			)}
			{checkedState && resource === "app::expense" && action === "view" && (
				<div className="ml-6">
					<label
						htmlFor={`${resource}-${action}-regions`}
						className="text-sm font-semibold"
					>
						Regions
					</label>
					<MultiSelect
						id={`${resource}-${action}-regions`}
						animation={0}
						options={[
							{ value: "NA", label: "NA" },
							{ value: "EMEA", label: "EMEA" },
							{ value: "APAC", label: "APAC" },
						]}
						value={regionCondition || []}
						onValueChange={(value) => {
							if (value.length === 0) {
								setRegionCondition(null);
								setCondition(null);
								handlePermissionChange({
									resource,
									action,
									checked: checkedState,
									condition: undefined,
								});
							} else {
								setRegionCondition(value);
								const newCondition = `R.attr.region in ${JSON.stringify(value)}`;
								setCondition(newCondition);
								handlePermissionChange({
									resource,
									action,
									checked: checkedState,
									condition: newCondition,
								});
							}
						}}
						placeholder="Select regions"
					/>
				</div>
			)}
		</div>
	);
}

// Main component
export default function Admin() {
	return (
		<div className="flex flex-col h-full">
			<div className="border-b border-slate-200 p-4">
				<div className="flex items-center justify-between">
					<h1 className="text-2xl font-semibold text-slate-800">Admin</h1>
				</div>
			</div>
			<div className="flex-1 overflow-auto p-4">
				<div className="w-2xl mx-auto">
					<Card>
						<CardHeader>
							<CardTitle>Users</CardTitle>
							<CardDescription>
								Manage the organization's users and their roles.
							</CardDescription>
						</CardHeader>
						<CardContent>
							<div className="flex flex-col gap-6">
								<UsersTable />
								<CreateRoleDialog />
							</div>
						</CardContent>
					</Card>
				</div>
			</div>
		</div>
	);
}
