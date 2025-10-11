/**
 * Tests for Linear Formatters Utility
 */

import {
	formatDate,
	getPriorityName,
	getPriorityIcon,
	PRIORITY_MAP,
	PRIORITY_ICONS,
	type PriorityLevel,
	type PriorityName,
	type PriorityIcon,
} from '../src/utils/linear-formatters';

describe('formatDate', () => {
	it('should format Date object to YYYY-MM-DD', () => {
		const date = new Date('2024-03-15T10:30:00Z');
		expect(formatDate(date)).toBe('2024-03-15');
	});

	it('should format ISO string to YYYY-MM-DD', () => {
		expect(formatDate('2024-03-15T10:30:00Z')).toBe('2024-03-15');
		expect(formatDate('2024-12-31T23:59:59Z')).toBe('2024-12-31');
	});

	it('should return empty string for null', () => {
		expect(formatDate(null)).toBe('');
	});

	it('should return empty string for undefined', () => {
		expect(formatDate(undefined)).toBe('');
	});

	it('should handle dates at midnight', () => {
		expect(formatDate('2024-01-01T00:00:00Z')).toBe('2024-01-01');
	});

	it('should handle leap year dates', () => {
		expect(formatDate('2024-02-29T12:00:00Z')).toBe('2024-02-29');
	});
});

describe('PRIORITY_MAP', () => {
	it('should have correct mapping for all priority levels', () => {
		expect(PRIORITY_MAP[0]).toBe('No Priority');
		expect(PRIORITY_MAP[1]).toBe('Urgent');
		expect(PRIORITY_MAP[2]).toBe('High');
		expect(PRIORITY_MAP[3]).toBe('Medium');
		expect(PRIORITY_MAP[4]).toBe('Low');
	});

	it('should have exactly 5 priority levels', () => {
		expect(Object.keys(PRIORITY_MAP)).toHaveLength(5);
	});
});

describe('PRIORITY_ICONS', () => {
	it('should have correct emoji mapping for all priority levels', () => {
		expect(PRIORITY_ICONS[0]).toBe('⚪');
		expect(PRIORITY_ICONS[1]).toBe('🔴');
		expect(PRIORITY_ICONS[2]).toBe('🟠');
		expect(PRIORITY_ICONS[3]).toBe('🟡');
		expect(PRIORITY_ICONS[4]).toBe('🟢');
	});

	it('should have exactly 5 priority icons', () => {
		expect(Object.keys(PRIORITY_ICONS)).toHaveLength(5);
	});
});

describe('getPriorityName', () => {
	it('should return correct name for valid priority levels', () => {
		expect(getPriorityName(0)).toBe('No Priority');
		expect(getPriorityName(1)).toBe('Urgent');
		expect(getPriorityName(2)).toBe('High');
		expect(getPriorityName(3)).toBe('Medium');
		expect(getPriorityName(4)).toBe('Low');
	});

	it('should return "No Priority" for invalid priority levels', () => {
		expect(getPriorityName(-1)).toBe('No Priority');
		expect(getPriorityName(5)).toBe('No Priority');
		expect(getPriorityName(99)).toBe('No Priority');
		expect(getPriorityName(999)).toBe('No Priority');
	});

	it('should handle edge case numbers', () => {
		expect(getPriorityName(0.5)).toBe('No Priority'); // Non-integer
		expect(getPriorityName(NaN)).toBe('No Priority');
		expect(getPriorityName(Infinity)).toBe('No Priority');
		expect(getPriorityName(-Infinity)).toBe('No Priority');
	});

	it('should be type-safe with PriorityLevel', () => {
		const validLevel: PriorityLevel = 2;
		const name: PriorityName = getPriorityName(validLevel);
		expect(name).toBe('High');
	});
});

describe('getPriorityIcon', () => {
	it('should return correct icon for valid priority levels', () => {
		expect(getPriorityIcon(0)).toBe('⚪');
		expect(getPriorityIcon(1)).toBe('🔴');
		expect(getPriorityIcon(2)).toBe('🟠');
		expect(getPriorityIcon(3)).toBe('🟡');
		expect(getPriorityIcon(4)).toBe('🟢');
	});

	it('should return white circle for invalid priority levels', () => {
		expect(getPriorityIcon(-1)).toBe('⚪');
		expect(getPriorityIcon(5)).toBe('⚪');
		expect(getPriorityIcon(99)).toBe('⚪');
		expect(getPriorityIcon(999)).toBe('⚪');
	});

	it('should handle edge case numbers', () => {
		expect(getPriorityIcon(0.5)).toBe('⚪'); // Non-integer
		expect(getPriorityIcon(NaN)).toBe('⚪');
		expect(getPriorityIcon(Infinity)).toBe('⚪');
		expect(getPriorityIcon(-Infinity)).toBe('⚪');
	});

	it('should be type-safe with PriorityLevel', () => {
		const validLevel: PriorityLevel = 1;
		const icon: PriorityIcon = getPriorityIcon(validLevel);
		expect(icon).toBe('🔴');
	});
});

describe('Type safety', () => {
	it('should infer PriorityLevel type correctly', () => {
		const level: PriorityLevel = 3;
		expect(level).toBe(3);

		// TypeScript should prevent invalid assignments
		// @ts-expect-error - 5 is not a valid PriorityLevel
		const invalidLevel: PriorityLevel = 5;
	});

	it('should infer PriorityName type correctly', () => {
		const name: PriorityName = 'Urgent';
		expect(name).toBe('Urgent');

		// TypeScript should prevent invalid assignments
		// @ts-expect-error - 'Invalid' is not a valid PriorityName
		const invalidName: PriorityName = 'Invalid';
	});

	it('should infer PriorityIcon type correctly', () => {
		const icon: PriorityIcon = '🔴';
		expect(icon).toBe('🔴');

		// TypeScript should prevent invalid assignments
		// @ts-expect-error - '❌' is not a valid PriorityIcon
		const invalidIcon: PriorityIcon = '❌';
	});
});
