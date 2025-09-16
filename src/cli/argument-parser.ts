import { consola } from 'consola';

export interface CLIOptions {
  downloadImages: boolean;
  downloadFiles: boolean;
  skipExistingImages: boolean;
  skipExistingFiles: boolean;
  downloadAllPages: boolean;
}

export interface ParsedArguments {
  url: string;
  options: CLIOptions;
}

export function parseArguments(): ParsedArguments {
  const args = process.argv.slice(2);

  if (args.length === 0) {
    consola.error('Please provide a Notion page URL as an argument');
    consola.info('Usage: npm run dev <notion-url> [options]');
    consola.info('Options:');
    consola.info('  --download-all-pages  For databases: download all pages as markdown');
    consola.info('  --skip-images         Skip downloading images (faster processing)');
    consola.info('  --skip-files          Skip downloading files/attachments');
    consola.info('  --skip-existing       Skip downloading files that already exist locally');
    process.exit(1);
  }

  const url = args[0];
  const options: CLIOptions = {
    downloadImages: !args.includes('--skip-images'),
    downloadFiles: !args.includes('--skip-files'),
    skipExistingImages: args.includes('--skip-existing'),
    skipExistingFiles: args.includes('--skip-existing'),
    downloadAllPages: args.includes('--download-all-pages')
  };

  return { url, options };
}