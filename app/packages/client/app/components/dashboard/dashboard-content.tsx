import { useUseCase } from "@/context/UseCaseContext";
import { ClaimsDashboard } from "./claims-dashboard";
import { ExpensesDashboard } from "./expenses-dashboard";
import { LoansDashboard } from "./loans-dashboard";
import { PatientsDashboard } from "./patients-dashboard";
import { TransactionsDashboard } from "./transactions-dashboard";

export function DashboardContent() {
	const { selectedUseCase } = useUseCase();

	switch (selectedUseCase) {
		case "expenses":
			return <ExpensesDashboard />;
		case "claims":
			return <ClaimsDashboard />;
		case "loans":
			return <LoansDashboard />;
		case "transactions":
			return <TransactionsDashboard />;
		case "patients":
			return <PatientsDashboard />;
		default:
			return <ExpensesDashboard />; // fallback to expenses
	}
}
