import { useCallback, useEffect, useMemo, useState } from "react";

import {
	readSessionStorage,
	readSessionStorageJSON,
	removeSessionStorage,
	writeSessionStorage,
	writeSessionStorageJSON,
} from "@/lib/storage";

const isBrowser = typeof window !== "undefined";

type ReadStorageValue<T> = () => T | null;
type WriteStorageValue<T> = (value: T) => void;

type UseHydratedSessionStorageOptions<T> = {
	fallbackValue: T;
	read: ReadStorageValue<T>;
	write: WriteStorageValue<T>;
	remove: () => void;
	shouldRemove?: (value: T) => boolean;
};

export function useHydratedSessionStorage<T>({
	fallbackValue,
	read,
	write,
	remove,
	shouldRemove,
}: UseHydratedSessionStorageOptions<T>) {
	const readValue = useCallback(() => (isBrowser ? read() : null), [read]);

	const [value, setValue] = useState<T>(() => {
		if (!isBrowser) {
			return fallbackValue;
		}

		const storedValue = readValue();
		return storedValue ?? fallbackValue;
	});

	const [isHydrated, setIsHydrated] = useState(() => !isBrowser);

	useEffect(() => {
		if (!isBrowser || isHydrated) {
			return;
		}

		const storedValue = readValue();
		setValue(storedValue ?? fallbackValue);
		setIsHydrated(true);
	}, [fallbackValue, isHydrated, readValue]);

	const storeValue = useCallback(
		(nextValue: T) => {
			setValue(nextValue);

			if (!isBrowser) {
				return;
			}

			if (shouldRemove?.(nextValue)) {
				remove();
			} else {
				write(nextValue);
			}

			setIsHydrated(true);
		},
		[remove, shouldRemove, write],
	);

	return useMemo(
		() => ({
			value,
			setValue: storeValue,
			isHydrated,
		}),
		[isHydrated, storeValue, value],
	);
}

export const createJSONSessionStorageHandlers = <T>(key: string) => ({
	read: () => readSessionStorageJSON<T>(key),
	write: (value: T) => writeSessionStorageJSON(key, value),
	remove: () => removeSessionStorage(key),
});

export const createStringSessionStorageHandlers = (key: string) => ({
	read: () => readSessionStorage(key),
	write: (value: string) => writeSessionStorage(key, value),
	remove: () => removeSessionStorage(key),
});
