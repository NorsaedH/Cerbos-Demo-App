// Helper to strip keys with undefined values to satisfy exactOptionalPropertyTypes
export function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
	const entries = Object.entries(obj).filter(([, v]) => v !== undefined);
	return Object.fromEntries(entries) as T;
}
