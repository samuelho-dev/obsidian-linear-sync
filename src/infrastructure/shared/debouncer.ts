/**
 * Debounce Helper Utility
 *
 * Provides reusable debouncing functionality for file system events and other async operations.
 * Prevents excessive function calls by delaying execution until a quiet period.
 */

/**
 * Debouncer for managing multiple debounced operations by key
 *
 * Useful for file watchers where each file should be debounced independently.
 */
export class DebounceMap<T = void> {
	private timers = new Map<string, NodeJS.Timeout>();

	constructor(private delay: number) {}

	/**
	 * Debounce an operation identified by key
	 *
	 * @param key - Unique identifier for the operation
	 * @param callback - Function to execute after debounce delay
	 */
	debounce(key: string, callback: () => T | Promise<T>) {
		// Clear existing timer for this key
		const existingTimer = this.timers.get(key);
		if (existingTimer) {
			clearTimeout(existingTimer);
		}

		// Set new timer
		const timer = setTimeout(() => {
			this.timers.delete(key);
			void callback();
		}, this.delay);

		this.timers.set(key, timer);
	}

	/**
	 * Cancel all pending debounced operations
	 */
	cancelAll() {
		for (const timer of this.timers.values()) {
			clearTimeout(timer);
		}
		this.timers.clear();
	}

	/**
	 * Cancel a specific debounced operation
	 *
	 * @param key - Key of the operation to cancel
	 */
	cancel(key: string) {
		const timer = this.timers.get(key);
		if (timer) {
			clearTimeout(timer);
			this.timers.delete(key);
		}
	}

	/**
	 * Check if an operation is currently pending
	 *
	 * @param key - Key to check
	 */
	isPending(key: string) {
		return this.timers.has(key);
	}

	/**
	 * Get the number of pending operations
	 */
	get pendingCount() {
		return this.timers.size;
	}
}

/**
 * Create a simple debounced function
 *
 * @param fn - Function to debounce
 * @param delay - Delay in milliseconds
 * @returns Debounced function
 */
export function createDebounced<T extends (...args: unknown[]) => unknown>(
	fn: T,
	delay: number
): T {
	let timer: NodeJS.Timeout | null = null;

	return ((...args: unknown[]) => {
		if (timer) {
			clearTimeout(timer);
		}

		timer = setTimeout(() => {
			timer = null;
			fn(...args);
		}, delay);
	}) as T;
}
