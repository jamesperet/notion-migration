import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

describe('CLI Argument Parser', () => {
  let originalArgv: string[];
  let exitSpy: any;

  beforeEach(() => {
    // Store original argv
    originalArgv = process.argv;

    // Mock process.exit to prevent actual exit
    exitSpy = vi.spyOn(process, 'exit').mockImplementation((code) => {
      throw new Error(`Process exit called with code ${code}`);
    });
  });

  afterEach(() => {
    // Restore original argv
    process.argv = originalArgv;

    // Restore mocks
    exitSpy.mockRestore();
  });

  it('should handle --help flag correctly', async () => {
    // Set up process.argv to simulate --help flag
    process.argv = ['node', 'index.ts', '--help'];

    // Dynamically import the argument parser to ensure fresh state
    const { parseArguments } = await import('../src/cli/argument-parser');

    // Test should throw an error due to process.exit(0)
    expect(() => {
      parseArguments();
    }).toThrow('Process exit called with code 0');
  });
});