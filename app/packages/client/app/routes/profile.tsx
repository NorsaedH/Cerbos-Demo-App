import { useOidcAccessToken } from "@axa-fr/react-oidc";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { useProfile } from "@/context/ProfileContext";

export default function Profile() {
	const { principal } = useProfile();
	const { accessTokenPayload } = useOidcAccessToken();
	return (
		<div className="flex flex-col h-full">
			<div className="border-b border-slate-200 p-4">
				<div className="flex items-center justify-between">
					<h1 className="text-2xl font-semibold text-slate-800">Reports</h1>
					<div className="flex gap-2"></div>
				</div>
			</div>

			<div className="flex flex-1">
				<div className="p-4 w-full">
					<div className="flex gap-6 w-full">
						<Card className="flex-1 h-fit">
							<CardHeader className="pb-3">
								<CardTitle>Profile</CardTitle>
								<CardDescription>
									The Principal object passed to Cerbos
								</CardDescription>
							</CardHeader>
							<CardContent>
								<pre className="text-xs bg-slate-100 p-2 rounded">
									<code>{JSON.stringify(principal, null, 2)}</code>
								</pre>
							</CardContent>
						</Card>

						<Card className="flex-1 h-fit">
							<CardHeader className="pb-3">
								<CardTitle>Token</CardTitle>
								<CardDescription>The JWT token payload</CardDescription>
							</CardHeader>
							<CardContent>
								<pre className="text-xs bg-slate-100 p-2 rounded">
									<code>{JSON.stringify(accessTokenPayload, null, 2)}</code>
								</pre>
							</CardContent>
						</Card>
					</div>
				</div>
			</div>
		</div>
	);
}
