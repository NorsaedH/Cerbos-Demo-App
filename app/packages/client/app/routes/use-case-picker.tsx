import { useOidc } from "@axa-fr/react-oidc";
import { ArrowRight } from "lucide-react";
import { useNavigate } from "react-router";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import {
	getUseCaseDescription,
	getUseCaseDisplayName,
	getUseCaseIcon,
	type UseCase,
	useUseCase,
} from "@/context/UseCaseContext";

export default function UseCasePicker() {
	const { availableUseCases, selectedUseCase, setSelectedUseCase } =
		useUseCase();
	const { isAuthenticated } = useOidc();
	const navigate = useNavigate();

	const handleSelectUseCase = (useCase: UseCase) => {
		setSelectedUseCase(useCase);
		if (isAuthenticated) {
			// If user is authenticated, go to home
			navigate("/home");
		} else {
			// If not authenticated, go to root for login
			navigate("/");
		}
	};

	const isChangingUseCase = true; // Always true since we always have a selected use case

	return (
		<div className="container mx-auto mt-8 max-w-6xl">
			<div className="rounded-lg border bg-card p-6">
				<div className="text-center mb-8">
					<h1 className="text-3xl font-bold mb-2">
						{isChangingUseCase ? "Change Use Case" : "Welcome to CerbFinance"}
					</h1>
					<p className="text-lg text-muted-foreground">
						{isChangingUseCase
							? "Select a different use case"
							: "Choose your use case to get started"}
					</p>
				</div>

				<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
					{availableUseCases.map((useCase) => (
						<Card
							key={useCase}
							className="transition-all hover:shadow-lg hover:scale-105 cursor-pointer"
							onClick={() => handleSelectUseCase(useCase)}
						>
							<CardHeader className="text-center">
								<div className="text-4xl mb-2">{getUseCaseIcon(useCase)}</div>
								<CardTitle>{getUseCaseDisplayName(useCase)}</CardTitle>
								<CardDescription>
									{getUseCaseDescription(useCase)}
								</CardDescription>
							</CardHeader>
							<CardContent className="text-center">
								<Button
									variant="outline"
									className="w-full"
									onClick={(e) => {
										e.stopPropagation();
										handleSelectUseCase(useCase);
									}}
								>
									Select {getUseCaseDisplayName(useCase)}
									<ArrowRight className="ml-2 h-4 w-4" />
								</Button>
							</CardContent>
						</Card>
					))}
				</div>

				<div className="mt-8 text-center">
					<p className="text-sm text-muted-foreground">
						Currently selected:{" "}
						<strong>{getUseCaseDisplayName(selectedUseCase)}</strong>
					</p>
					<Button
						variant="ghost"
						onClick={() =>
							isAuthenticated ? navigate("/home") : navigate("/")
						}
						className="mt-2"
					>
						{isAuthenticated ? "Continue to Dashboard" : "Continue to Login"}
					</Button>
				</div>
			</div>
		</div>
	);
}
