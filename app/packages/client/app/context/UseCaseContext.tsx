import {
	createContext,
	type ReactNode,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useState,
} from "react";
import { readSessionStorage, writeSessionStorage } from "@/lib/storage";

export type UseCase =
	| "expenses"
	| "claims"
	| "loans"
	| "transactions"
	| "patients";

type UseCaseProviderProps = { children: ReactNode };

interface IUseCaseContext {
	selectedUseCase: UseCase;
	setSelectedUseCase: (useCase: UseCase) => void;
	availableUseCases: UseCase[];
}

const UseCaseContext = createContext<IUseCaseContext | undefined>(undefined);

const AVAILABLE_USE_CASES: UseCase[] = [
	"expenses",
	"claims",
	"loans",
	"transactions",
	"patients",
];

const SELECTED_USE_CASE_KEY = "selectedUseCase";

const DEFAULT_USE_CASE: UseCase = "expenses";

export const UseCaseProvider = ({ children }: UseCaseProviderProps) => {
	const [selectedUseCase, setSelectedUseCaseState] = useState<UseCase>(() => {
		const stored = readSessionStorage(SELECTED_USE_CASE_KEY);

		if (stored && AVAILABLE_USE_CASES.includes(stored as UseCase)) {
			return stored as UseCase;
		}

		return DEFAULT_USE_CASE;
	});

	useEffect(() => {
		writeSessionStorage(SELECTED_USE_CASE_KEY, selectedUseCase);
	}, [selectedUseCase]);

	const handleSetUseCase = useCallback((useCase: UseCase) => {
		setSelectedUseCaseState(useCase);
	}, []);

	const value = useMemo<IUseCaseContext>(
		() => ({
			selectedUseCase,
			setSelectedUseCase: handleSetUseCase,
			availableUseCases: AVAILABLE_USE_CASES,
		}),
		[handleSetUseCase, selectedUseCase],
	);

	return (
		<UseCaseContext.Provider value={value}>{children}</UseCaseContext.Provider>
	);
};

export const useUseCase = () => {
	const context = useContext(UseCaseContext);
	if (context === undefined) {
		throw new Error("useUseCase must be used within a UseCaseProvider");
	}

	return context;
};

export const getUseCaseDisplayName = (useCase: UseCase): string => {
	const names: Record<UseCase, string> = {
		expenses: "Expenses",
		claims: "Claims",
		loans: "Loans",
		transactions: "Transactions",
		patients: "Patients",
	};
	return names[useCase];
};

export const getUseCaseIcon = (useCase: UseCase): string => {
	const icons: Record<UseCase, string> = {
		expenses: "📝",
		claims: "🔍",
		loans: "🏦",
		transactions: "💰",
		patients: "🏥",
	};
	return icons[useCase];
};

export const getUseCaseDescription = (useCase: UseCase): string => {
	const descriptions: Record<UseCase, string> = {
		expenses: "Manage business expenses and reimbursements",
		claims: "Process and track insurance claims",
		loans: "Handle loan applications and approvals",
		transactions: "Monitor financial transactions",
		patients: "Manage patient records and healthcare data",
	};
	return descriptions[useCase];
};
