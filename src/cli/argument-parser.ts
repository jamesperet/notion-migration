import { consola } from 'consola';

export interface CLIOptions {
  downloadImages: boolean;
  downloadFiles: boolean;
  skipExistingImages: boolean;
  skipExistingFiles: boolean;
  downloadAllPages: boolean;
  configPath?: string;
}

export interface ParsedArguments {
  url?: string;
  options: CLIOptions;
}

export function parseArguments(): ParsedArguments {
  const args = process.argv.slice(2);

  // Handle help flag
  if (args.includes('--help') || args.includes('-h')) {
    consola.info('Usage:');
    consola.info('  npm run dev <notion-url> [options]          # Single URL mode');
    consola.info('  npm run dev --config <config-file>          # Workflow mode');
    consola.info('Options:');
    consola.info('  --download-all-pages  For databases: download all pages as markdown');
    consola.info('  --skip-images         Skip downloading images (faster processing)');
    consola.info('  --skip-files          Skip downloading files/attachments');
    consola.info('  --skip-existing       Skip downloading files that already exist locally');
    consola.info('  --config <path>       Use custom configuration file');
    consola.info('  --help, -h            Show this help message');
    process.exit(0);
  }

  // Parse config path first
  let configPath: string | undefined;
  const configIndex = args.indexOf('--config');
  if (configIndex !== -1 && configIndex + 1 < args.length) {
    configPath = args[configIndex + 1];
  }

  // Check if we're running in config-only mode (workflow mode)
  if (configPath && args.length === 2 && args[0] === '--config') {
    // Config-only mode: no URL required
    const options: CLIOptions = {
      downloadImages: !args.includes('--skip-images'),
      downloadFiles: !args.includes('--skip-files'),
      skipExistingImages: args.includes('--skip-existing'),
      skipExistingFiles: args.includes('--skip-existing'),
      downloadAllPages: args.includes('--download-all-pages'),
      configPath
    };
    return { options };
  }

  // Traditional mode: URL required
  if (args.length === 0 || (!configPath && args.length < 1)) {
    consola.error('Please provide a Notion page URL as an argument, or use --config for workflow mode');
    consola.info('Usage:');
    consola.info('  npm run dev <notion-url> [options]          # Single URL mode');
    consola.info('  npm run dev --config <config-file>          # Workflow mode');
    consola.info('Options:');
    consola.info('  --download-all-pages  For databases: download all pages as markdown');
    consola.info('  --skip-images         Skip downloading images (faster processing)');
    consola.info('  --skip-files          Skip downloading files/attachments');
    consola.info('  --skip-existing       Skip downloading files that already exist locally');
    consola.info('  --config <path>       Use custom configuration file');
    process.exit(1);
  }

  // Get URL (skip config arguments)
  let url: string;
  if (configPath) {
    // Find first non-config argument
    const filteredArgs = args.filter((arg, index) =>
      arg !== '--config' && args[index - 1] !== '--config'
    );
    url = filteredArgs[0];
  } else {
    url = args[0];
  }

  const options: CLIOptions = {
    downloadImages: !args.includes('--skip-images'),
    downloadFiles: !args.includes('--skip-files'),
    skipExistingImages: args.includes('--skip-existing'),
    skipExistingFiles: args.includes('--skip-existing'),
    downloadAllPages: args.includes('--download-all-pages'),
    configPath
  };

  return { url, options };
}