export interface CheckLog {
	ts: Date;
	location: "server" | "ai-llm" | "client";
	principalId: string;
	resourceKind: string;
	resourceId: string;
	action: string;
	allowed: boolean;
	scope?: string;
}

export let serverChecks: CheckLog[] = [];

export function resetServerChecks() {
	serverChecks = [];
}
