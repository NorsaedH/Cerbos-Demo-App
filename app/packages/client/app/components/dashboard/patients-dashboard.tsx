import { ArrowRight } from "lucide-react";
import { href, Link } from "react-router";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PatientsTable } from "@/use-cases/patients/components/patients-table";
import { useListPatientsQuery } from "@/use-cases/patients/queries/listPatientsQuery";

export function PatientsDashboard() {
	const { data: patients, isLoading, isError } = useListPatientsQuery();

	if (isLoading || !patients) {
		return (
			<div className="fixed inset-0 flex items-center justify-center bg-white">
				<div className="text-lg font-semibold">Loading...</div>
			</div>
		);
	}

	if (isError) {
		return (
			<div className="fixed inset-0 flex items-center justify-center bg-white">
				<div className="text-lg font-semibold">Error loading patients</div>
			</div>
		);
	}

	// Calculate age from date of birth
	const calculateAge = (dateOfBirth: string) => {
		const today = new Date();
		const birthDate = new Date(dateOfBirth);
		let age = today.getFullYear() - birthDate.getFullYear();
		const monthDiff = today.getMonth() - birthDate.getMonth();
		if (
			monthDiff < 0 ||
			(monthDiff === 0 && today.getDate() < birthDate.getDate())
		) {
			age--;
		}
		return age;
	};

	// Transform status to match dashboard display
	const getDisplayStatus = (status: string) => {
		switch (status) {
			case "ACTIVE":
				return "stable";
			case "INACTIVE":
				return "monitoring";
			case "DISCHARGED":
				return "improving";
			case "TRANSFERRED":
				return "treatment";
			default:
				return "stable";
		}
	};

	const statusCounts = patients.reduce(
		(acc, patient) => {
			const displayStatus = getDisplayStatus(patient.status);
			acc[displayStatus] = (acc[displayStatus] || 0) + 1;
			return acc;
		},
		{} as Record<string, number>,
	);

	const conditionCounts = patients.reduce(
		(acc, patient) => {
			const condition = patient.medicalCondition;
			acc[condition] = (acc[condition] || 0) + 1;
			return acc;
		},
		{} as Record<string, number>,
	);

	return (
		<div className="flex flex-col h-full">
			<div className="border-b border-slate-200 p-4">
				<div className="flex items-center justify-between">
					<div className="flex items-center gap-2">
						<span className="text-2xl">🏥</span>
						<h1 className="text-2xl font-semibold text-slate-800">
							Patients Overview
						</h1>
					</div>
					<div className="flex gap-2">
						<Tabs defaultValue="patients">
							<TabsList>
								<TabsTrigger value="patients">Patients</TabsTrigger>
								<TabsTrigger value="analytics">Analytics</TabsTrigger>
							</TabsList>
						</Tabs>
					</div>
				</div>
			</div>

			<div className="flex-1 overflow-auto p-4">
				<div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
					{/* Patients by Condition */}
					<div>
						<div className="flex items-center justify-between mb-4">
							<h2 className="text-lg font-medium text-slate-800">
								Patients by Condition
							</h2>
							<div className="text-sm text-slate-500">Medical Conditions</div>
						</div>

						<div className="space-y-4">
							{Object.keys(conditionCounts).map((condition) => (
								<div
									key={condition}
									className="flex items-center justify-between"
								>
									<div className="flex-1">
										<div className="text-sm font-medium mb-1">{condition}</div>
										<div className="h-2 bg-slate-100 rounded-full overflow-hidden">
											<div
												className="h-full bg-teal-500 rounded-full"
												style={{
													width: `${
														(conditionCounts[condition] / patients.length) * 100
													}%`,
												}}
											/>
										</div>
									</div>
									<div className="ml-4 text-right font-medium">
										{conditionCounts[condition]} patients
									</div>
								</div>
							))}

							<div className="flex items-center justify-between pt-4 border-t border-slate-200 mt-6">
								<div className="text-lg font-semibold">Total Patients</div>
								<div className="text-2xl font-bold">{patients.length}</div>
							</div>
						</div>
					</div>

					{/* Recent Patients */}
					<div>
						<div className="flex items-center justify-between mb-4">
							<h2 className="text-lg font-medium text-slate-800">
								Recent Visits
							</h2>
							<Link
								to={href("/patients")}
								className="text-sm text-blue-600 hover:underline flex items-center"
							>
								View all <ArrowRight className="h-3 w-3 ml-1" />
							</Link>
						</div>

						<div className="space-y-6">
							{patients.slice(0, 3).map((patient) => {
								const age = calculateAge(patient.dateOfBirth);
								const displayStatus = getDisplayStatus(patient.status);
								return (
									<div key={patient.id} className="flex flex-col">
										<div className="flex items-center justify-between mb-1">
											<div className="font-medium">{patient.patientName}</div>
											<div className="text-sm text-slate-500">Age {age}</div>
										</div>
										<div className="flex items-center justify-between">
											<div className="text-sm text-slate-500">
												{patient.medicalCondition} • {patient.admissionDate}
											</div>
											<span
												className={`text-xs px-2 py-1 rounded-full ${
													displayStatus === "stable"
														? "bg-green-100 text-green-800"
														: displayStatus === "improving"
															? "bg-blue-100 text-blue-800"
															: displayStatus === "monitoring"
																? "bg-yellow-100 text-yellow-800"
																: "bg-orange-100 text-orange-800"
												}`}
											>
												{displayStatus}
											</span>
										</div>
									</div>
								);
							})}
						</div>
					</div>
				</div>

				{/* Quick Actions */}
				<div className="mt-6 grid grid-cols-3 gap-4">
					<div className="border rounded-md p-4 text-center">
						<div className="text-2xl font-bold text-green-600">
							{statusCounts.stable + statusCounts.improving || 0}
						</div>
						<div className="text-sm text-slate-500">Stable/Improving</div>
					</div>
					<div className="border rounded-md p-4 text-center">
						<div className="text-2xl font-bold text-yellow-600">
							{statusCounts.monitoring || 0}
						</div>
						<div className="text-sm text-slate-500">Under Monitoring</div>
					</div>
					<div className="border rounded-md p-4 text-center">
						<div className="text-2xl font-bold text-orange-600">
							{statusCounts.treatment || 0}
						</div>
						<div className="text-sm text-slate-500">Active Treatment</div>
					</div>
				</div>

				{/* Patients Table */}
				<div className="mt-8">
					<div className="border rounded-md overflow-hidden">
						<PatientsTable />
					</div>
				</div>
			</div>
		</div>
	);
}
