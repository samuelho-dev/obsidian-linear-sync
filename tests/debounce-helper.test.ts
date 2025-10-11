/**
 * Tests for Debounce Helper utilities
 */

import { DebounceMap, createDebounced } from '../src/infrastructure/shared/debouncer';

describe('DebounceMap', () => {
	beforeEach(() => {
		jest.useFakeTimers();
	});

	afterEach(() => {
		jest.useRealTimers();
	});

	it('should debounce multiple calls to same key', async () => {
		const debouncer = new DebounceMap(100);
		const callback = jest.fn();

		debouncer.debounce('key1', callback);
		debouncer.debounce('key1', callback);
		debouncer.debounce('key1', callback);

		// Callback should not be called yet
		expect(callback).not.toHaveBeenCalled();

		// Fast-forward time
		jest.advanceTimersByTime(100);

		// Wait for async operations
		await Promise.resolve();

		// Callback should be called only once
		expect(callback).toHaveBeenCalledTimes(1);
	});

	it('should handle multiple keys independently', async () => {
		const debouncer = new DebounceMap(100);
		const callback1 = jest.fn();
		const callback2 = jest.fn();

		debouncer.debounce('key1', callback1);
		debouncer.debounce('key2', callback2);

		jest.advanceTimersByTime(100);
		await Promise.resolve();

		expect(callback1).toHaveBeenCalledTimes(1);
		expect(callback2).toHaveBeenCalledTimes(1);
	});

	it('should cancel all pending operations', () => {
		const debouncer = new DebounceMap(100);
		const callback = jest.fn();

		debouncer.debounce('key1', callback);
		debouncer.debounce('key2', callback);

		expect(debouncer.pendingCount).toBe(2);

		debouncer.cancelAll();

		expect(debouncer.pendingCount).toBe(0);

		jest.advanceTimersByTime(100);

		expect(callback).not.toHaveBeenCalled();
	});

	it('should cancel specific operation', async () => {
		const debouncer = new DebounceMap(100);
		const callback1 = jest.fn();
		const callback2 = jest.fn();

		debouncer.debounce('key1', callback1);
		debouncer.debounce('key2', callback2);

		debouncer.cancel('key1');

		jest.advanceTimersByTime(100);
		await Promise.resolve();

		expect(callback1).not.toHaveBeenCalled();
		expect(callback2).toHaveBeenCalledTimes(1);
	});

	it('should track pending operations', () => {
		const debouncer = new DebounceMap(100);

		debouncer.debounce('key1', jest.fn());

		expect(debouncer.isPending('key1')).toBe(true);
		expect(debouncer.isPending('key2')).toBe(false);
	});

	it('should handle async callbacks', async () => {
		const debouncer = new DebounceMap(100);
		const asyncCallback = jest.fn(async () => {
			return Promise.resolve('result');
		});

		debouncer.debounce('key1', asyncCallback);

		jest.advanceTimersByTime(100);
		await Promise.resolve();

		expect(asyncCallback).toHaveBeenCalledTimes(1);
	});

	it('should reset timer on repeated debounce', async () => {
		const debouncer = new DebounceMap(100);
		const callback = jest.fn();

		debouncer.debounce('key1', callback);

		// Advance 50ms
		jest.advanceTimersByTime(50);

		// Debounce again (resets timer)
		debouncer.debounce('key1', callback);

		// Advance another 50ms (total 100ms, but timer was reset at 50ms)
		jest.advanceTimersByTime(50);

		// Callback should not be called yet
		expect(callback).not.toHaveBeenCalled();

		// Advance remaining 50ms
		jest.advanceTimersByTime(50);
		await Promise.resolve();

		// Now callback should be called
		expect(callback).toHaveBeenCalledTimes(1);
	});
});

describe('createDebounced', () => {
	beforeEach(() => {
		jest.useFakeTimers();
	});

	afterEach(() => {
		jest.useRealTimers();
	});

	it('should debounce function calls', () => {
		const fn = jest.fn();
		const debounced = createDebounced(fn, 100);

		debounced();
		debounced();
		debounced();

		expect(fn).not.toHaveBeenCalled();

		jest.advanceTimersByTime(100);

		expect(fn).toHaveBeenCalledTimes(1);
	});

	it('should pass arguments to debounced function', () => {
		const fn = jest.fn((a: number, b: string) => {
			return a + b;
		});
		const debounced = createDebounced(fn, 100);

		debounced(42, 'test');

		jest.advanceTimersByTime(100);

		expect(fn).toHaveBeenCalledWith(42, 'test');
	});

	it('should use latest arguments when called multiple times', () => {
		const fn = jest.fn();
		const debounced = createDebounced(fn, 100);

		debounced('first');
		debounced('second');
		debounced('third');

		jest.advanceTimersByTime(100);

		expect(fn).toHaveBeenCalledTimes(1);
		expect(fn).toHaveBeenCalledWith('third');
	});
});
