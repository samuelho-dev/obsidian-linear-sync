/**
 * Sample test to verify Jest setup
 */

describe('Jest Setup', () => {
	it('should run tests', () => {
		expect(true).toBe(true);
	});

	it('should support TypeScript', () => {
		const testValue: string = 'TypeScript works';
		expect(testValue).toBe('TypeScript works');
	});

	it('should mock Obsidian API', () => {
		const { Notice } = require('obsidian');
		const notice = new Notice('Test message');
		expect(notice.message).toBe('Test message');
	});
});
