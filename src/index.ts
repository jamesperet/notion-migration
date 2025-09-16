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
import { WorkflowEngine } from './services/workflow-engine';
import { WorkflowConfig } from './types/config';
import { promises as fs } from 'fs';

dotenv.config();

async function main() {
  const notionToken = process.env.NOTION_TOKEN;

  if (!notionToken) {
    consola.error('NOTION_TOKEN environment variable is required');
    process.exit(1);
  }

  const { url: pageUrl, options } = parseArguments();

  try {
    // Check if we're running in workflow mode
    if (options.configPath && await isWorkflowConfig(options.configPath)) {
      await runWorkflowMode(options.configPath);
    } else if (pageUrl) {
      await runSingleUrlMode(pageUrl, options, notionToken);
    } else {
      consola.error('No URL provided for single URL mode');
      process.exit(1);
    }
  } catch (error) {
    consola.error('Failed to process:', error);
    process.exit(1);
  }
}

async function isWorkflowConfig(configPath: string): Promise<boolean> {
  try {
    const configContent = await fs.readFile(configPath, 'utf-8');
    const config = JSON.parse(configContent);
    return config.globalConfig && config.workflows;
  } catch (error) {
    return false;
  }
}

async function runWorkflowMode(configPath: string): Promise<void> {
  consola.info(`Running in workflow mode with config: ${configPath}`);

  const configContent = await fs.readFile(configPath, 'utf-8');
  const workflowConfig: WorkflowConfig = JSON.parse(configContent);

  const workflowEngine = new WorkflowEngine(workflowConfig);
  const results = await workflowEngine.processAllWorkflows();

  // Report final results
  consola.success('All workflows completed!');
  console.log('\n=== WORKFLOW SUMMARY ===');
  for (const result of results) {
    console.log(`\nWorkflow: ${result.workflowName}`);
    console.log(`- Pages processed: ${result.pagesProcessed}`);
    console.log(`- Images downloaded: ${result.imagesDownloaded}`);
    console.log(`- Files downloaded: ${result.filesDownloaded}`);
    if (result.errors.length > 0) {
      console.log(`- Errors: ${result.errors.length}`);
      result.errors.forEach(error => console.log(`  - ${error}`));
    }
  }
}

async function runSingleUrlMode(pageUrl: string, options: any, notionToken: string): Promise<void> {
  consola.info('Running in single URL mode');

  // Load configuration
  const config = await ConfigLoader.loadConfig(options.configPath);
  if (options.configPath) {
    consola.info(`Using configuration file: ${options.configPath}`);
  }

  const reporter = new ProgressReporter();
  const pageProcessor = new PageProcessor(reporter);
  const databaseProcessor = new DatabaseProcessor(reporter);

  const client = new NotionClient(notionToken);
  const result = await client.extractFromUrl(pageUrl);

  // Ensure output directory exists (using config)
  await ensureDirectoryExists(config.output.baseDir);

  if ('blocks' in result) {
    // This is a single page
    consola.info(`Processing single page: ${result.title}`);
    await pageProcessor.processPage(result, config.output.baseDir, config);
  } else {
    // This is a database
    consola.info(`📊 Detected database: "${result.title}" with ${result.pages.length} pages`);

    if (!options.downloadAllPages) {
      consola.warn('⚠️  Database detected but --download-all-pages flag not provided');
      consola.info('🔍 This will only list the pages without downloading their content');
      consola.info('💡 To download all pages as markdown files, run with: --download-all-pages');
      consola.info('');
    }

    reporter.reportDatabaseExtracted(result.title, result.pages.length);

    if (options.downloadAllPages) {
      consola.info('🚀 Downloading all pages from database...');
      await databaseProcessor.processDatabasePages(result, config.output.baseDir, config);
    } else {
      consola.info('📋 Listing database pages (content not downloaded):');
      reporter.reportDatabasePagesListed();
      result.pages.forEach((page, index) => {
        reporter.reportDatabasePage(index, page.id, page.url);
      });
      consola.info('');
      consola.info('💡 To download all these pages, re-run with: --download-all-pages');
    }
  }
}

main();