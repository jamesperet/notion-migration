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

  it('should parse single URL without --download-all-pages flag', async () => {
    // Set up process.argv to simulate single URL mode
    process.argv = ['node', 'index.ts', 'https://notion.so/test-page-123'];

    const { parseArguments } = await import('../src/cli/argument-parser');
    const result = parseArguments();

    expect(result.url).toBe('https://notion.so/test-page-123');
    expect(result.options.downloadAllPages).toBe(false);
    expect(result.options.downloadImages).toBe(true);
    expect(result.options.downloadFiles).toBe(true);
  });

  it('should parse single URL with --download-all-pages flag', async () => {
    // Set up process.argv to simulate single URL mode with database flag
    process.argv = ['node', 'index.ts', 'https://notion.so/test-database-123', '--download-all-pages'];

    const { parseArguments } = await import('../src/cli/argument-parser');
    const result = parseArguments();

    expect(result.url).toBe('https://notion.so/test-database-123');
    expect(result.options.downloadAllPages).toBe(true);
  });

  it('should parse URL with skip flags', async () => {
    // Set up process.argv to simulate URL with skip flags
    process.argv = ['node', 'index.ts', 'https://notion.so/test-page-123', '--skip-images', '--skip-files'];

    const { parseArguments } = await import('../src/cli/argument-parser');
    const result = parseArguments();

    expect(result.url).toBe('https://notion.so/test-page-123');
    expect(result.options.downloadImages).toBe(false);
    expect(result.options.downloadFiles).toBe(false);
    expect(result.options.downloadAllPages).toBe(false);
  });
});