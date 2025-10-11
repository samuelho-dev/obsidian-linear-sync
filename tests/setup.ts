/**
 * Jest test setup file
 * Runs before each test file
 */

// Global test utilities
global.console = {
	...console,
	// Suppress console.log in tests unless debugging
	log: jest.fn(),
	debug: jest.fn(),
	info: jest.fn(),
	warn: jest.fn(),
	error: jest.fn(),
};
