import { useOidc, useOidcUser } from "@axa-fr/react-oidc";
import { ArrowRight, Check } from "lucide-react";

import { useNavigate } from "react-router";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useProfile } from "@/context/ProfileContext";
import { cn } from "@/lib/utils";

export default function OrganizationPicker() {
	const { organizations, activeOrganization, setActiveOrganization } =
		useProfile();
	const navigate = useNavigate();
	const { logout } = useOidc();
	const { oidcUser } = useOidcUser();

	return (
		<div className="container mx-auto mt-8 max-w-4xl">
			<div className="rounded-lg border bg-card p-6">
				<h3 className="mb-6 text-2xl font-semibold">Select Organization</h3>

				{organizations.length > 0 ? (
					<div className="flex flex-col gap-4">
						{organizations.map((org) => (
							<Card
								key={org.id}
								className={cn(
									"transition-colors",
									activeOrganization?.id === org.id && "border-primary",
								)}
							>
								<CardContent className="flex items-center justify-between p-6">
									<div className="space-y-1">
										<h4 className="text-xl font-semibold">{org.displayName}</h4>
										<p className="text-sm text-muted-foreground">
											Alias: {org.alias}
										</p>
										<p className="text-sm text-muted-foreground">
											ID: {org.id}
										</p>
									</div>
									<div className="flex items-center gap-4">
										{activeOrganization?.id === org.id && (
											<Check className="h-5 w-5 text-primary" />
										)}
										<Button
											variant="secondary"
											onClick={() => {
												setActiveOrganization(org);
												navigate("/home");
											}}
										>
											Select
											<ArrowRight className="ml-2 h-4 w-4" />
										</Button>
									</div>
								</CardContent>
							</Card>
						))}
					</div>
				) : (
					<p className="text-muted-foreground">No organizations available</p>
				)}
			</div>

			<div className="mt-6 flex flex-wrap items-center justify-center gap-4">
				<p className="text-muted-foreground">Logged in as {oidcUser.email}</p>
				<Button variant="outline" onClick={() => logout()}>
					Logout
				</Button>
			</div>
		</div>
	);
}
