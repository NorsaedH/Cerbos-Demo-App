import { useOidc } from "@axa-fr/react-oidc";
import { useEffect } from "react";
import { useNavigate } from "react-router";

export default function Index() {
	const { isAuthenticated } = useOidc();
	const navigate = useNavigate();

	useEffect(() => {
		// Check if user has selected a use case
		let selectedUseCase = sessionStorage.getItem("selectedUseCase");

		if (!selectedUseCase) {
			// No use case selected, set default to expenses and write to sessionStorage
			const defaultUseCase = "expenses";
			sessionStorage.setItem("selectedUseCase", defaultUseCase);
			selectedUseCase = defaultUseCase;
		}

		if (isAuthenticated) {
			// Use case selected and authenticated, go to organization selection
			navigate("/select-organization");
		}
		// If use case is selected but not authenticated, stay on this page for login
	}, [isAuthenticated, navigate]);

	const selectedUseCase =
		sessionStorage.getItem("selectedUseCase") || "expenses";

	return (
		<div className="flex flex-col items-center justify-center min-h-screen bg-gray-50">
			<div className="text-center">
				<h1 className="text-3xl font-bold mb-4">Welcome to CerbFinance</h1>
				<p className="text-lg text-gray-600 mb-8">
					You've selected:{" "}
					<strong>
						{selectedUseCase.charAt(0).toUpperCase() + selectedUseCase.slice(1)}
					</strong>
				</p>
				<p className="text-gray-500">Please log in to continue</p>
			</div>
		</div>
	);
}
