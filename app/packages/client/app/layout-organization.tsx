import { useChat } from "@ai-sdk/react";
import { useOidc } from "@axa-fr/react-oidc";
import { DefaultChatTransport } from "ai";
import { DollarSign, Loader, Search, Send, StarsIcon } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { href, Link, NavLink, Outlet, useNavigate } from "react-router";
import { ChatWindow } from "@/components/chat-window";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadingOverlay } from "@/components/ui/loading-overlay";
import { OrganizationProvider } from "@/context/OrganizationContext";
import { useProfile } from "@/context/ProfileContext";
import { getUseCaseIcon, useUseCase } from "@/context/UseCaseContext";
import { cn } from "@/lib/utils";
import { AuditView } from "./components/audit-view";
import { Avatar, AvatarFallback } from "./components/ui/avatar";
import { Badge } from "./components/ui/badge";
import { useStats } from "./context/StatsContext";
import {
	UIPermissionsProvider,
	useUIPermissions,
} from "./context/UIPermissionsContext";

interface SidebarItemProps {
	icon: ReactNode;
	label: string;
	createPath?: string;
	path?: string;
	allowed: boolean;
}

export default function AppOrganizationLayout() {
	return (
		<OrganizationProvider>
			<UIPermissionsProvider>
				<Body />
			</UIPermissionsProvider>
		</OrganizationProvider>
	);
}

function Body() {
	const navigate = useNavigate();
	const { activeOrganization, principal, isActiveOrganizationHydrated } =
		useProfile();
	const { selectedUseCase } = useUseCase();
	const { logout } = useOidc();
	const permissions = useUIPermissions();

	const { resetDatabase, isResetting } = useStats();

	useEffect(() => {
		if (!isActiveOrganizationHydrated || activeOrganization) {
			return;
		}

		navigate("/select-organization");
	}, [activeOrganization, isActiveOrganizationHydrated, navigate]);

	const sidebarItems: SidebarItemProps[] = [
		{
			icon: "🏠",
			label: "Home",
			path: href("/home"),
			allowed: true,
		},
		{
			icon: "📝",
			label: "Expenses",
			path: href("/expenses"),
			createPath: href("/expenses/create"),
			allowed: selectedUseCase === "expenses" && permissions.expenses,
		},
		{
			icon: "🏦",
			label: "Loans",
			path: href("/loans"),
			createPath: href("/loans/create"),
			allowed: selectedUseCase === "loans" && permissions.loans,
		},
		{
			icon: "🏥",
			label: "Patients",
			path: href("/patients"),
			createPath: href("/patients/create"),
			allowed: selectedUseCase === "patients" && permissions.patients,
		},
		{
			icon: "💰",
			label: "Transactions",
			path: href("/transactions"),
			createPath: href("/transactions/create"),
			allowed: selectedUseCase === "transactions" && permissions.transactions,
		},
		{
			icon: "📋",
			label: "Claims",
			path: href("/claims"),
			createPath: href("/claims/create"),
			allowed: selectedUseCase === "claims" && permissions.claims,
		},
		{
			icon: "📊",
			label: "Reports",
			path: "/reports",
			allowed: permissions.reports,
		},
		{ icon: "💳", label: "Tax", path: "/tax", allowed: permissions.tax },
		{ icon: "⚙️", label: "Admin", path: "/admin", allowed: permissions.admin },
	];
	return (
		<div className="flex h-screen flex-col bg-slate-50">
			{/* Loading Overlay */}
			<LoadingOverlay
				isVisible={isResetting}
				message="Resetting demo data..."
			/>
			{/* Top Navigation Bar */}
			<header className="flex h-16 items-center justify-between bg-slate-900 px-4">
				<div className="flex items-center">
					<Link
						to={href("/home")}
						className="flex items-center text-xl font-semibold text-white"
					>
						<DollarSign /> CerbFinance
					</Link>
				</div>

				<div className="relative mx-4 flex-1 max-w-2xl">
					<Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
					<Input
						type="search"
						placeholder="Search"
						className="h-9 w-full bg-slate-800 pl-10 text-white placeholder:text-slate-400 border-slate-700 focus-visible:ring-slate-600"
					/>
				</div>

				<div className="flex items-center gap-3">
					{principal.roles.map((r) => (
						<Badge key={r}>Role: {r}</Badge>
					))}

					<Badge>Region: {principal.attr.region}</Badge>
					<Badge>Department: {principal.attr.department}</Badge>
					<div className="flex items-center gap-2">
						<div className="text-right">
							<div className="text-sm font-medium text-white">
								{principal.attr.firstName} {principal.attr.lastName}
							</div>
							<div className="text-xs text-slate-300">
								<Link to={href("/select-organization")}>
									{activeOrganization?.displayName}
								</Link>
							</div>
						</div>

						<Avatar className="h-8 w-8 border border-slate-700" asChild>
							<Link to={href("/profile")}>
								<AvatarFallback>
									{(principal.attr.firstName as string).charAt(0)}
									{(principal.attr.lastName as string).charAt(0)}
								</AvatarFallback>
							</Link>
						</Avatar>
						<Button
							variant={"destructive"}
							onClick={() => {
								logout();
							}}
						>
							Logout
						</Button>
					</div>
				</div>
			</header>

			{/* Main Content Area */}
			<div className="flex flex-1 overflow-hidden">
				{/* Sidebar */}
				<aside className="w-64 border-r border-slate-200 bg-white">
					<nav className="flex flex-col gap-1 p-2">
						{sidebarItems
							.filter((i) => i.allowed)
							.map((item) => (
								<SidebarItem key={item.label} {...item} />
							))}
					</nav>
				</aside>

				{/* Main Content */}
				<main className={cn("flex-1 overflow-auto")}>
					<Outlet />
				</main>

				{/* AI Chat Sidebar */}
				<AIChat />
			</div>

			{/* Chat Footer */}
			<footer className="border-t border-slate-200 bg-white">
				<div className="relative flex items-center">
					<div className="flex">
						<AuditViewer />

						<FooterAction
							label="Use Case"
							icon={getUseCaseIcon(selectedUseCase)}
							onClick={() => navigate("/select-use-case")}
						/>

						<FooterAction
							label="Reset Demo"
							icon="💥"
							loading={isResetting}
							onClick={() => {
								if (!confirm("Are you sure you want to reset the demo?")) {
									return;
								}
								resetDatabase()
									.then(() => {
										window.location.reload();
									})
									.catch((error) => {
										console.error("Failed to reset demo data", error);
									});
							}}
						/>
					</div>
					<div className="flex flex-1 border-l border-slate-200"></div>
				</div>
			</footer>
		</div>
	);
}

function AuditViewer() {
	const [open, setOpen] = useState(false);
	return (
		<>
			<AuditView isOpen={open} onClose={() => setOpen(false)} />
			<FooterAction
				label="Audit Log"
				icon="⚙️"
				onClick={() => {
					setOpen(!open);
				}}
			/>
		</>
	);
}

function AIChat() {
	const { selectedUseCase } = useUseCase();
	const { messages, sendMessage, status } = useChat({
		transport: new DefaultChatTransport({
			api: `${import.meta.env.VITE_API_HOST}/api/v1/${selectedUseCase}/ai`,
		}),
	});

	const [chatOpen, setChatOpen] = useState(false);
	const [inputValue, setInputValue] = useState("");

	return (
		<>
			<ChatWindow
				isOpen={chatOpen}
				onClose={() => setChatOpen(false)}
				messages={messages}
				status={status}
			/>

			{/* Floating Action Button to open chat */}
			{!chatOpen && (
				<Button
					onClick={() => setChatOpen(true)}
					className="fixed bottom-6 right-6 h-14 w-14 rounded-full shadow-lg hover:shadow-xl transition-shadow"
					size="icon"
				>
					<StarsIcon className="h-6 w-6" />
				</Button>
			)}

			{/* Chat input - positioned at bottom of sidebar */}
			{chatOpen && (
				<div className="fixed bottom-0 right-0 w-lg border-t border-l border-slate-200 bg-white p-3 z-50">
					<form
						onSubmit={(e) => {
							e.preventDefault();
							if (inputValue.trim()) {
								sendMessage({ text: inputValue });
								setInputValue("");
							}
						}}
						className="flex items-center gap-2"
					>
						<Input
							value={inputValue}
							onChange={(e) => setInputValue(e.target.value)}
							placeholder="Ask me anything..."
							className="flex-1"
							autoFocus
						/>
						{/* {selectedUseCase === "expenses" && (
							<div className="flex items-center gap-1 text-xs">
								<Checkbox
									checked={mode === "RAG"}
									onCheckedChange={(checked) => {
										setMode(checked ? "RAG" : "MCP");
									}}
								/>
								<span>RAG</span>
							</div>
						)} */}
						<Button type="submit" size="sm">
							{status === "ready" ? <Send /> : <Loader />}
						</Button>
					</form>
				</div>
			)}
		</>
	);
}

function SidebarItem({ icon, label, path }: SidebarItemProps) {
	return (
		<NavLink
			to={path || "#"}
			className={({ isActive }) =>
				cn(
					"flex items-center justify-between rounded-md px-3 py-2 text-sm font-medium",
					isActive
						? "bg-blue-50 text-blue-600"
						: "text-slate-700 hover:bg-slate-100",
				)
			}
		>
			<div className="flex items-center gap-3">
				<span className="text-slate-500">{icon}</span>
				<span>{label}</span>
			</div>
			{/* {createPath && (
        <Button
          size="icon"
          variant="ghost"
          className="h-5 w-5 rounded-full bg-blue-500 p-0 text-white hover:bg-blue-600"
          onClick={() => {
            navigate(createPath);
          }}
        >
          <Plus className="h-3 w-3" />
        </Button>
      )} */}
		</NavLink>
	);
}

interface ChatTabProps {
	label: string;
	icon: string;
	loading?: boolean;
	onClick: () => void;
}

function FooterAction({ label, icon, onClick, loading }: ChatTabProps) {
	return (
		<Button variant={"ghost"} asChild onClick={onClick} disabled={loading}>
			<div
				className={cn(
					"flex w-24 h-15 flex-col items-center justify-center border-r border-slate-200 py-2 text-xs cursor-pointer",
					"text-slate-500 hover:bg-slate-50",
				)}
			>
				<span>{loading ? <Loader /> : icon}</span>
				<span>{label}</span>
			</div>
		</Button>
	);
}
