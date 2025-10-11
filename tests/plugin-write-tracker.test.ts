/**
 * Tests for Plugin Write Tracker
 */

import { PluginWriteTracker } from '../src/infrastructure/obsidian/write-tracker';

describe('PluginWriteTracker', () => {
	beforeEach(() => {
		jest.useFakeTimers();
	});

	afterEach(() => {
		jest.useRealTimers();
	});

	it('should track recent writes', () => {
		const tracker = new PluginWriteTracker(1000);

		tracker.markWrite('file1.md');

		expect(tracker.wasRecentlyWritten('file1.md')).toBe(true);
		expect(tracker.wasRecentlyWritten('file2.md')).toBe(false);
	});

	it('should expire writes after TTL', () => {
		const tracker = new PluginWriteTracker(1000);

		tracker.markWrite('file1.md');

		expect(tracker.wasRecentlyWritten('file1.md')).toBe(true);

		// Advance time past TTL
		jest.advanceTimersByTime(1001);

		expect(tracker.wasRecentlyWritten('file1.md')).toBe(false);
	});

	it('should track multiple files independently', () => {
		const tracker = new PluginWriteTracker(1000);

		tracker.markWrite('file1.md');
		tracker.markWrite('file2.md');

		expect(tracker.wasRecentlyWritten('file1.md')).toBe(true);
		expect(tracker.wasRecentlyWritten('file2.md')).toBe(true);
	});

	it('should consume write markers', () => {
		const tracker = new PluginWriteTracker(1000);

		tracker.markWrite('file1.md');

		expect(tracker.consumeWrite('file1.md')).toBe(true);
		expect(tracker.wasRecentlyWritten('file1.md')).toBe(false);
	});

	it('should return false when consuming non-existent marker', () => {
		const tracker = new PluginWriteTracker(1000);

		expect(tracker.consumeWrite('file1.md')).toBe(false);
	});

	it('should clear all markers', () => {
		const tracker = new PluginWriteTracker(1000);

		tracker.markWrite('file1.md');
		tracker.markWrite('file2.md');

		expect(tracker.trackedCount).toBe(2);

		tracker.clear();

		expect(tracker.trackedCount).toBe(0);
		expect(tracker.wasRecentlyWritten('file1.md')).toBe(false);
	});

	it('should clean up expired markers', () => {
		const tracker = new PluginWriteTracker(1000);

		tracker.markWrite('file1.md');

		// Advance time to expire file1
		jest.advanceTimersByTime(1001);

		tracker.markWrite('file2.md');

		// trackedCount should trigger cleanup and return only file2
		expect(tracker.trackedCount).toBe(1);
	});

	it('should update write time when marking same file twice', () => {
		const tracker = new PluginWriteTracker(1000);

		tracker.markWrite('file1.md');

		// Advance 500ms
		jest.advanceTimersByTime(500);

		// Mark again (resets timer)
		tracker.markWrite('file1.md');

		// Advance another 600ms (total 1100ms, but write was reset at 500ms)
		jest.advanceTimersByTime(600);

		// Should still be tracked (1100ms total, but only 600ms since last mark)
		expect(tracker.wasRecentlyWritten('file1.md')).toBe(true);
	});

	it('should use default TTL of 1000ms', () => {
		const tracker = new PluginWriteTracker();

		tracker.markWrite('file1.md');

		jest.advanceTimersByTime(999);
		expect(tracker.wasRecentlyWritten('file1.md')).toBe(true);

		jest.advanceTimersByTime(2);
		expect(tracker.wasRecentlyWritten('file1.md')).toBe(false);
	});

	it('should allow custom TTL', () => {
		const tracker = new PluginWriteTracker(500);

		tracker.markWrite('file1.md');

		jest.advanceTimersByTime(499);
		expect(tracker.wasRecentlyWritten('file1.md')).toBe(true);

		jest.advanceTimersByTime(2);
		expect(tracker.wasRecentlyWritten('file1.md')).toBe(false);
	});
});
