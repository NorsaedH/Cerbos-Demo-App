const isBrowser = typeof window !== "undefined";

const warn = (message: string, error: unknown) => {
	if (typeof console !== "undefined") {
		console.warn(message, error);
	}
};

export const readSessionStorage = (key: string): string | null => {
	if (!isBrowser) {
		return null;
	}

	try {
		return window.sessionStorage.getItem(key);
	} catch (error) {
		warn(`Failed to read sessionStorage key "${key}"`, error);
		return null;
	}
};

export const writeSessionStorage = (key: string, value: string) => {
	if (!isBrowser) {
		return;
	}

	try {
		window.sessionStorage.setItem(key, value);
	} catch (error) {
		warn(`Failed to write sessionStorage key "${key}"`, error);
	}
};

export const removeSessionStorage = (key: string) => {
	if (!isBrowser) {
		return;
	}

	try {
		window.sessionStorage.removeItem(key);
	} catch (error) {
		warn(`Failed to remove sessionStorage key "${key}"`, error);
	}
};

export const readSessionStorageJSON = <T>(key: string): T | null => {
	const value = readSessionStorage(key);
	if (!value) {
		return null;
	}

	try {
		return JSON.parse(value) as T;
	} catch (error) {
		warn(`Failed to parse sessionStorage key "${key}"`, error);
		removeSessionStorage(key);
		return null;
	}
};

export const writeSessionStorageJSON = (key: string, value: unknown) => {
	writeSessionStorage(key, JSON.stringify(value));
};
