import dotenv from 'dotenv';
import { consola } from 'consola';
import { join } from 'path';
import { NotionClient } from './services/notion-client';
import { parseArguments } from './cli/argument-parser';
import { ProgressReporter } from './cli/progress-reporter';
import { PageProcessor } from './processors/page-processor';
import { DatabaseProcessor } from './processors/database-processor';
import { ensureDirectoryExists } from './utils/file-utils';
import { ConfigLoader } from './config/config-loader';

dotenv.config();

async function main() {
  const notionToken = process.env.NOTION_TOKEN;

  if (!notionToken) {
    consola.error('NOTION_TOKEN environment variable is required');
    process.exit(1);
  }

  const { url: pageUrl, options } = parseArguments();

  // Load configuration
  const config = await ConfigLoader.loadConfig(options.configPath);
  if (options.configPath) {
    consola.info(`Using configuration file: ${options.configPath}`);
  }

  const reporter = new ProgressReporter();
  const pageProcessor = new PageProcessor(reporter);
  const databaseProcessor = new DatabaseProcessor(reporter);

  try {
    const client = new NotionClient(notionToken);
    const result = await client.extractFromUrl(pageUrl);

    // Ensure output directory exists (using config)
    await ensureDirectoryExists(config.output.baseDir);

    if ('blocks' in result) {
      await pageProcessor.processPage(result, config, options);
    } else {
      reporter.reportDatabaseExtracted(result.title, result.pages.length);

      if (options.downloadAllPages) {
        await databaseProcessor.processDatabasePages(result, config, options, notionToken);
      } else {
        reporter.reportDatabasePagesListed();
        result.pages.forEach((page, index) => {
          reporter.reportDatabasePage(index, page.id, page.url);
        });
      }
    }

  } catch (error) {
    consola.error('Failed to extract:', error);
    process.exit(1);
  }
}

main();