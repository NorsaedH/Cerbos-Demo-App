import { useQuery } from "@tanstack/react-query";
import {
	createContext,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";

type StatsProviderProps = { children: React.ReactNode };

interface CheckLog {
	ts: Date;
	location: "server" | "client" | "api-gateway" | "ai-llm";
	principalId: string;
	resourceKind: string;
	resourceId: string;
	action: string;
	allowed: boolean;
	scope: string;
}

interface IStatsContext {
	stats: Stats;
	recordClientCheck: (_: CheckLog) => void;
	setServerChecks: (_: CheckLog[]) => void;
	reset: () => Promise<void>;
	resetDatabase: () => Promise<void>;
	pollerEnabled: (enabled: boolean) => void;
	enabled: boolean;
	isResetting: boolean;
}

interface Stats {
	clientChecks: CheckLog[];
	serverChecks: CheckLog[];
}

const StatsContext = createContext<IStatsContext | undefined>(undefined);

export const StatsProvider = ({ children }: StatsProviderProps) => {
	const [stats, setStats] = useState<Stats>({
		clientChecks: [],
		serverChecks: [],
	});

	const [enabled, setEnabled] = useState(false);
	const [isResetting, setIsResetting] = useState(false);

	const resetControllerRef = useRef<AbortController | null>(null);
	const resetDatabaseControllerRef = useRef<AbortController | null>(null);
	const apiHost = import.meta.env.VITE_API_HOST;

	useEffect(
		() => () => {
			resetControllerRef.current?.abort();
			resetDatabaseControllerRef.current?.abort();
		},
		[],
	);

	const recordClientCheck = useCallback((data: CheckLog) => {
		setStats((state) => ({
			...state,
			clientChecks: [...state.clientChecks, data],
		}));
	}, []);

	const setServerChecks = useCallback((data: CheckLog[]) => {
		setStats((state) => ({ ...state, serverChecks: data }));
	}, []);

	const reset = useCallback(async () => {
		resetControllerRef.current?.abort();
		const controller = new AbortController();
		resetControllerRef.current = controller;

		try {
			const response = await fetch(`${apiHost}/api/v1/_/usage/reset`, {
				method: "POST",
				signal: controller.signal,
			});

			if (!response.ok) {
				throw new Error(
					`Failed to reset usage stats (status ${response.status})`,
				);
			}

			setStats({
				clientChecks: [],
				serverChecks: [],
			});
		} catch (error) {
			if (error instanceof DOMException && error.name === "AbortError") {
				return;
			}

			console.error("Failed to reset usage stats", error);
		} finally {
			if (resetControllerRef.current === controller) {
				resetControllerRef.current = null;
			}
		}
	}, []);

	const resetDatabase = useCallback(async () => {
		resetDatabaseControllerRef.current?.abort();
		const controller = new AbortController();
		resetDatabaseControllerRef.current = controller;

		setIsResetting(true);
		try {
			const response = await fetch(`${apiHost}/api/v1/_/usage/resetDatabase`, {
				method: "POST",
				signal: controller.signal,
			});

			if (!response.ok) {
				throw new Error(
					`Failed to reset demo database (status ${response.status})`,
				);
			}
		} catch (error) {
			if (error instanceof DOMException && error.name === "AbortError") {
				return;
			}

			console.error("Failed to reset demo database", error);
			throw error;
		} finally {
			if (resetDatabaseControllerRef.current === controller) {
				resetDatabaseControllerRef.current = null;
			}
			setIsResetting(false);
		}
	}, []);

	const pollerEnabled = useCallback((isEnabled: boolean) => {
		setEnabled(isEnabled);
	}, []);

	const value = useMemo<IStatsContext>(
		() => ({
			stats,
			recordClientCheck,
			setServerChecks,
			reset,
			resetDatabase,
			pollerEnabled,
			enabled,
			isResetting,
		}),
		[
			stats,
			recordClientCheck,
			setServerChecks,
			reset,
			resetDatabase,
			pollerEnabled,
			enabled,
			isResetting,
		],
	);

	return (
		<StatsContext.Provider value={value}>{children}</StatsContext.Provider>
	);
};

export const useStats = () => {
	const context = useContext(StatsContext);
	if (context === undefined) {
		throw new Error("useStats must be used within a StatsContext");
	}

	return context;
};

export const StatsChecker = (): React.ReactElement => {
	const { setServerChecks, enabled } = useStats();
	useQuery({
		queryKey: ["stats"],

		queryFn: async ({ signal }): Promise<CheckLog[]> => {
			const response = await fetch(
				`${import.meta.env.VITE_API_HOST}/api/v1/_/usage`,
				{ signal },
			);

			if (!response.ok) {
				throw new Error(`Failed to fetch stats (status ${response.status})`);
			}

			const res = await response.json();
			const data = (res.server as CheckLog[]).map((event) => ({
				...event,
				ts: new Date((event as CheckLog).ts),
			}));

			setServerChecks(data);
			return data;
		},
		enabled,
		refetchInterval: enabled ? 1000 : false,
	});

	return <div />;
};
