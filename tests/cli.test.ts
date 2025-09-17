import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { setupCommander } from '../src/cli/commander-setup';

describe('CLI Commander Setup', () => {
  let originalArgv: string[];
  let mockExit: any;
  let mockConsoleLog: any;

  beforeEach(() => {
    // Store original argv
    originalArgv = process.argv;

    // Mock process.exit to prevent actual exit
    mockExit = vi.spyOn(process, 'exit').mockImplementation((code) => {
      throw new Error(`Process exit called with code ${code}`);
    });

    // Mock console.log to capture help output
    mockConsoleLog = vi.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    // Restore original argv
    process.argv = originalArgv;

    // Restore mocks
    mockExit.mockRestore();
    mockConsoleLog.mockRestore();
  });

  it('should handle help command correctly', () => {
    const program = setupCommander();

    // Set up process.argv to simulate help flag
    process.argv = ['node', 'notion-migrate', '--help'];

    // Test should throw an error due to process.exit(0)
    expect(() => {
      program.parse();
    }).toThrow('Process exit called with code 0');
  });

  it('should parse extract command with URL', () => {
    const program = setupCommander();

    // Mock the command handler to capture arguments
    const mockHandler = vi.fn();
    program.commands[0].action(mockHandler);

    // Set up process.argv to simulate extract command
    process.argv = ['node', 'notion-migrate', 'extract', 'https://notion.so/test-page-123'];

    program.parse();

    // Commander.js only includes options that have defaults or are explicitly set
    expect(mockHandler).toHaveBeenCalledWith(
      'https://notion.so/test-page-123',
      {
        // These have defaults in commander-setup.ts
        flattenSeparator: '--',
        hierarchyStrategy: 'hierarchy',
        maxDepth: 10
        // Options without defaults are not included unless explicitly set
      },
      expect.any(Object) // The command object
    );
  });

  it('should parse extract command with --download-all-pages flag', () => {
    const program = setupCommander();

    const mockHandler = vi.fn();
    program.commands[0].action(mockHandler);

    process.argv = ['node', 'notion-migrate', 'extract', 'https://notion.so/test-database-123', '--download-all-pages'];

    program.parse();

    expect(mockHandler).toHaveBeenCalledWith(
      'https://notion.so/test-database-123',
      expect.objectContaining({
        downloadAllPages: true
      }),
      expect.any(Object) // The command object
    );
  });

  it('should parse extract command with skip flags', () => {
    const program = setupCommander();

    const mockHandler = vi.fn();
    program.commands[0].action(mockHandler);

    process.argv = ['node', 'notion-migrate', 'extract', 'https://notion.so/test-page-123', '--skip-images', '--skip-files'];

    program.parse();

    expect(mockHandler).toHaveBeenCalledWith(
      'https://notion.so/test-page-123',
      expect.objectContaining({
        skipImages: true,
        skipFiles: true
      }),
      expect.any(Object) // The command object
    );
  });

  it('should parse workflow command correctly', () => {
    const program = setupCommander();

    const mockHandler = vi.fn();
    program.commands[1].action(mockHandler);

    process.argv = ['node', 'notion-migrate', 'workflow', 'config.json'];

    program.parse();

    expect(mockHandler).toHaveBeenCalledWith(
      'config.json',
      {}, // Empty options object when no options are set
      expect.any(Object) // The command object
    );
  });

  it('should have correct command structure', () => {
    const program = setupCommander();

    expect(program.name()).toBe('notion-migrate');
    expect(program.commands).toHaveLength(2);
    expect(program.commands[0].name()).toBe('extract');
    expect(program.commands[1].name()).toBe('workflow');
  });
});