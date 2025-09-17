import chalk from 'chalk';
import path from 'path';
import { Logger } from './logger';
import { ProgressManager } from './progress-manager';
import { NotionClient } from '../services/notion-client';
import { WorkflowEngine } from '../services/workflow-engine';
import { PageProcessor } from '../processors/page-processor';
import { DatabaseProcessor } from '../processors/database-processor';
import { ConfigLoader } from '../config/config-loader';
import { Config, WorkflowConfig, RecursiveConfig } from '../types/config';
import { NotionPage, NotionDatabase } from '../types/notion';
import { DEFAULT_RECURSIVE_CONFIG } from '../config/default-config';
import { LinkRegistryBuilder } from '../services/link-registry';
import { NotionPageService } from '../services/notion-page';
import { HierarchyPathGenerator } from '../services/hierarchy-path-generator';
import { sanitizeFilename } from '../utils/file-utils';
interface CLIOptions {
  skipImages: boolean;
  skipFiles: boolean;
  skipExisting: boolean;
  downloadAllPages: boolean;
  configPath?: string;
  recursive?: boolean;
  hierarchyStrategy?: string;
  maxDepth?: number;
  flattenSeparator?: string;
}

export interface ExtractOptions {
  downloadAllPages?: boolean;
  skipImages?: boolean;
  skipFiles?: boolean;
  skipExisting?: boolean;
  config?: string;
  quiet?: boolean;
  verbose?: boolean;
  recursive?: boolean;
  hierarchyStrategy?: string;
  maxDepth?: number;
  flattenSeparator?: string;
}

export interface WorkflowOptions {
  parallel?: boolean;
  quiet?: boolean;
  verbose?: boolean;
}

export async function handleExtractCommand(
  url: string,
  options: ExtractOptions
): Promise<void> {
  const logger = new Logger();
  const progressManager = new ProgressManager();

  try {
    logger.info(chalk.blue('notion-migrate') + chalk.gray(' extract'));
    console.log('');

    // Load configuration
    const configLoader = new ConfigLoader();
    const config: Config = options.config ?
      await configLoader.loadFromFile(options.config) :
      configLoader.getDefaultConfig();

    // Process recursive configuration from CLI options
    const recursiveConfig: RecursiveConfig | undefined = options.recursive ? {
      ...DEFAULT_RECURSIVE_CONFIG,
      enabled: true,
      strategy: (options.hierarchyStrategy as any) || 'hierarchy',
      maxDepth: options.maxDepth || 10,
      flattenSeparator: options.flattenSeparator || '--'
    } : undefined;

    // Merge CLI recursive config with loaded config
    if (recursiveConfig) {
      config.recursive = { ...config.recursive, ...recursiveConfig };
    }

    // Create CLI options object for backward compatibility
    const cliOptions: CLIOptions = {
      skipImages: options.skipImages || false,
      skipFiles: options.skipFiles || false,
      skipExisting: options.skipExisting || false,
      downloadAllPages: options.downloadAllPages || false,
      configPath: options.config,
      recursive: options.recursive,
      hierarchyStrategy: options.hierarchyStrategy,
      maxDepth: options.maxDepth,
      flattenSeparator: options.flattenSeparator
    };

    // Initialize Notion client
    if (!process.env.NOTION_TOKEN) {
      logger.error('NOTION_TOKEN environment variable is required');
      logger.info('Create a .env file with: NOTION_TOKEN=your_token_here');
      process.exit(1);
    }

    const notionClient = new NotionClient(process.env.NOTION_TOKEN);

    // Extract content from URL
    const spinnerId = 'url-analysis';
    logger.createSpinner(spinnerId, 'Analyzing Notion URL...');

    try {
      const result = await notionClient.extractFromUrl(url);

      if ('blocks' in result) {
        // This is a page
        logger.succeedSpinner(spinnerId, 'Page extracted successfully');
        await handlePageExtraction(result, config, cliOptions, logger);
      } else {
        // This is a database
        logger.succeedSpinner(spinnerId, `Database "${result.title}" found (${result.pages.length} pages)`);
        await handleDatabaseExtraction(result, config, cliOptions, logger, options.downloadAllPages || false);
      }

    } catch (error: any) {
      logger.failSpinner(spinnerId, `Failed: ${error.message}`);
      throw error;
    }

  } catch (error: any) {
    logger.error(`Extraction failed: ${error.message}`);
    process.exit(1);
  }
}

export async function handleWorkflowCommand(
  configPath: string,
  options: WorkflowOptions
): Promise<void> {
  const logger = new Logger();

  try {
    logger.info(chalk.blue('notion-migrate') + chalk.gray(' workflow'));
    console.log('');

    // Load workflow configuration
    const configLoader = new ConfigLoader();
    const workflowConfig: WorkflowConfig = await configLoader.loadWorkflowFromFile(configPath);

    logger.info(`Configuration loaded: ${workflowConfig.workflows.length} workflows found`);
    console.log('');

    // Initialize workflow engine
    const workflowEngine = new WorkflowEngine(workflowConfig);

    // Process all workflows
    const results = await workflowEngine.processAllWorkflows();

    // Show final summary
    logger.success('All workflows completed!');
    console.log('');

    const totalPages = results.reduce((sum, r) => sum + r.pagesProcessed, 0);
    const totalImages = results.reduce((sum, r) => sum + r.imagesDownloaded, 0);
    const totalFiles = results.reduce((sum, r) => sum + r.filesDownloaded, 0);
    const totalErrors = results.reduce((sum, r) => sum + r.errors.length, 0);

    logger.info(chalk.bold('WORKFLOW SUMMARY'));
    logger.info(chalk.gray('─'.repeat(50)));

    results.forEach(result => {
      const status = result.errors.length > 0 ?
        chalk.yellow('⚠') : chalk.green('✔');

      logger.info(`${status} ${chalk.bold(result.workflowName)}`);
      logger.info(`   ${chalk.gray('Pages:')} ${result.pagesProcessed}`);
      logger.info(`   ${chalk.gray('Images:')} ${result.imagesDownloaded}`);
      logger.info(`   ${chalk.gray('Files:')} ${result.filesDownloaded}`);

      if (result.errors.length > 0) {
        logger.info(`   ${chalk.red('Errors:')} ${result.errors.length}`);
      }
    });

    logger.info(chalk.gray('─'.repeat(50)));
    logger.info(`${chalk.bold('TOTALS:')} ${totalPages} pages, ${totalImages} images, ${totalFiles} files`);

    if (totalErrors > 0) {
      logger.warning(`${totalErrors} errors occurred (check individual workflow logs)`);
    }

  } catch (error: any) {
    logger.error(`Workflow processing failed: ${error.message}`);
    process.exit(1);
  }
}

async function handlePageExtraction(
  page: NotionPage,
  config: Config,
  cliOptions: CLIOptions,
  logger: Logger
): Promise<void> {
  const pageProcessor = new PageProcessor();

  // Check if recursive processing is enabled
  if (config.recursive?.enabled) {
    await handleRecursivePageExtraction(page, config, cliOptions, logger);
  } else {
    await handleSinglePageExtraction(page, config, cliOptions, logger, pageProcessor);
  }
}

async function handleSinglePageExtraction(
  page: NotionPage,
  config: Config,
  cliOptions: CLIOptions,
  logger: Logger,
  pageProcessor: PageProcessor
): Promise<void> {
  const processingSpinner = 'page-processing';
  logger.createSpinner(processingSpinner, `Processing page "${page.title}"...`);

  try {
    const result = await pageProcessor.processPage(
      page,
      config.output.baseDir,
      config
    );

    const summary = [
      `Page "${page.title}" processed successfully`,
      `📄 Blocks: converted`,
      `🖼️  Images: ${result.downloadedImages}/${result.totalImages} downloaded`,
      `📎 Files: ${result.downloadedFiles}/${result.totalFiles} downloaded`
    ];

    logger.succeedSpinner(processingSpinner, summary[0]);
    summary.slice(1).forEach(line => logger.info('  ' + line));

  } catch (error: any) {
    logger.failSpinner(processingSpinner, `Processing failed: ${error.message}`);
    throw error;
  }
}

async function handleRecursivePageExtraction(
  page: NotionPage,
  config: Config,
  cliOptions: CLIOptions,
  logger: Logger
): Promise<void> {
  const notionClient = new NotionClient(process.env.NOTION_TOKEN!);
  const linkRegistryBuilder = new LinkRegistryBuilder();
  const pageProcessor = new PageProcessor();

  // Phase 1: Build link registry with child pages
  const registrySpinner = 'registry-building';
  logger.createSpinner(registrySpinner, 'Discovering child pages...');

  try {
    // Add root page to registry
    const rootOutputPath = path.join(config.output.baseDir, 'pages', `${sanitizeFilename(page.title)}.md`);
    linkRegistryBuilder.addPage(page, rootOutputPath, undefined, 'root');

    // Discover and register child pages
    if (config.recursive) {
      const notionPageService = new NotionPageService(notionClient.getClient());
      const childPages = await notionPageService.discoverChildPages(page.id, config.recursive);

      if (childPages.length > 0) {
        const pathGenerator = new HierarchyPathGenerator(config.recursive);

        for (const childPage of childPages) {
          const outputPath = pathGenerator.generatePath(childPage, path.join(config.output.baseDir, 'pages'));
          linkRegistryBuilder.addChildPage(childPage, outputPath, undefined, 'root');
        }

        logger.succeedSpinner(registrySpinner, `Found ${childPages.length + 1} pages total (1 root + ${childPages.length} children)`);
      } else {
        logger.succeedSpinner(registrySpinner, 'No child pages found');
      }
    }

    const linkRegistry = linkRegistryBuilder.buildRegistry();

    // Phase 2: Process all pages
    const processingSpinner = 'page-processing';
    logger.createSpinner(processingSpinner, `Processing pages with ${config.recursive?.strategy || 'hierarchy'} strategy...`);

    let totalPagesProcessed = 0;
    let totalImagesDownloaded = 0;
    let totalFilesDownloaded = 0;

    // Process root page
    const rootResult = await pageProcessor.processPage(
      page,
      config.output.baseDir,
      config,
      linkRegistry
    );
    totalPagesProcessed++;
    totalImagesDownloaded += rootResult.downloadedImages;
    totalFilesDownloaded += rootResult.downloadedFiles;

    // Process child pages
    if (config.recursive) {
      const notionPageService = new NotionPageService(notionClient.getClient());
      const childPages = await notionPageService.discoverChildPages(page.id, config.recursive);

      for (const childPageInfo of childPages) {
        try {
          // Extract full child page content using the URL
          const fullChildPage = await notionPageService.extractPageFromUrl(childPageInfo.url);

          if (fullChildPage) {
            // Get the output path for this child page from the registry
            const outputPath = linkRegistry[childPageInfo.id]?.outputPath;
            if (outputPath) {
              // Create hierarchy context for this child page
              const hierarchyContext = {
                hierarchyLevel: childPageInfo.hierarchyLevel,
                parentPath: childPageInfo.parentPath,
                pageOrder: childPageInfo.pageOrder
              };

              const childResult = await pageProcessor.processPage(
                fullChildPage,
                config.output.baseDir,
                config,
                linkRegistry,
                undefined, // linkOverrideManager
                undefined, // databaseName
                hierarchyContext
              );
              totalPagesProcessed++;
              totalImagesDownloaded += childResult.downloadedImages;
              totalFilesDownloaded += childResult.downloadedFiles;
            }
          }
        } catch (error) {
          logger.warning(`Failed to process child page "${childPageInfo.title}": ${error instanceof Error ? error.message : String(error)}`);
        }
      }
    }

    const summary = [
      `Recursive extraction completed`,
      `📄 Pages: ${totalPagesProcessed} processed`,
      `🖼️  Images: ${totalImagesDownloaded} downloaded`,
      `📎 Files: ${totalFilesDownloaded} downloaded`,
      `📁 Strategy: ${config.recursive?.strategy || 'hierarchy'}`
    ];

    logger.succeedSpinner(processingSpinner, summary[0]);
    summary.slice(1).forEach(line => logger.info('  ' + line));

  } catch (error: any) {
    logger.failSpinner(registrySpinner, `Recursive extraction failed: ${error.message}`);
    throw error;
  }
}

async function handleDatabaseExtraction(
  database: NotionDatabase,
  config: Config,
  cliOptions: CLIOptions,
  logger: Logger,
  downloadAllPages: boolean
): Promise<void> {
  if (!downloadAllPages) {
    logger.info(`Database "${database.title}" found with ${database.pages.length} pages`);
    logger.info('Use --download-all-pages to extract all pages as markdown');
    return;
  }

  const databaseProcessor = new DatabaseProcessor();

  const processingSpinner = 'database-processing';
  logger.createSpinner(processingSpinner, `Processing database "${database.title}"...`);

  try {
    await databaseProcessor.processDatabasePages(
      database,
      config.output.baseDir,
      config
    );

    logger.succeedSpinner(processingSpinner, `Database "${database.title}" processed successfully`);
    logger.info(`  📊 Database: ${database.title}`);
    logger.info(`  📄 Pages: ${database.pages.length} processed`);

  } catch (error: any) {
    logger.failSpinner(processingSpinner, `Database processing failed: ${error.message}`);
    throw error;
  }
}