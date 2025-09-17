import { promises as fs } from 'fs';
import { join } from 'path';
import { Client } from '@notionhq/client';
import { NotionDatabase, NotionPage, NotionDatabasePage } from '../types/notion';
import { NotionPageService } from '../services/notion-page';
import { ProgressReporter, ProcessingStats } from '../cli/progress-reporter';
import { ConverterFactory } from './converter-factory';
import { sanitizeFilename, ensureDirectoryExists } from '../utils/file-utils';
import { Config, TemplateVariables } from '../types/config';
import { TemplateEngine } from '../config/template-engine';
import { LinkRegistryBuilder } from '../services/link-registry';
import { LinkTransformer } from '../services/link-transformer';
import { LinkOverrideManager } from '../services/link-override-manager';
import { LinkRegistry } from '../types/links';

export class DatabaseProcessor {
  private reporter: ProgressReporter;
  private converterFactory: ConverterFactory;
  private pageService: NotionPageService;

  constructor(reporter?: ProgressReporter) {
    this.reporter = reporter || new ProgressReporter();
    this.converterFactory = new ConverterFactory(this.reporter);

    // Create Notion client and page service for fetching full page content
    const client = new Client({ auth: process.env.NOTION_TOKEN });
    this.pageService = new NotionPageService(client);
  }

  async processDatabasePages(
    database: NotionDatabase,
    outputDir: string,
    config: Config,
    linkRegistry?: LinkRegistry,
    linkOverrideManager?: LinkOverrideManager
  ): Promise<ProcessingStats> {
    const stats: ProcessingStats = {
      processedCount: 0,
      totalImages: 0,
      totalFiles: 0,
      downloadedImages: 0,
      downloadedFiles: 0
    };

    this.reporter.reportBatchStart(database.pages.length, database.title);

    // Use provided link registry or build one for just this database
    let effectiveLinkRegistry = linkRegistry;
    const pagesWithPaths: Array<{ page: NotionPage; filePath: string }> = [];

    if (!effectiveLinkRegistry) {
      // Phase 1: Build link registry by extracting all pages and computing their paths
      const registryBuilder = new LinkRegistryBuilder();

      this.reporter.reportProcessing('Building link registry...');

      // Add the database itself to the registry
      const databaseFilename = TemplateEngine.processTemplate(
        config.output.structure.pages.pattern,
        {
          title: database.title,
          'page-id': database.id,
          'database-name': database.title
        }
      );
      // Use the configured directory or no subdirectory if empty
      const pageDirectory = config.output.structure.pages.directory;
      const databasePath = pageDirectory
        ? join(outputDir, pageDirectory, databaseFilename)
        : join(outputDir, databaseFilename);
      registryBuilder.addDatabase(database, databasePath);

      for (const [index, databasePage] of database.pages.entries()) {
        try {
          // Silent extraction

          // Extract the full page content from the database page URL
          const fullPage = await this.pageService.extractPageFromUrl(databasePage.url);

          const variables: TemplateVariables = {
            title: fullPage.title,
            'page-id': fullPage.id,
            'database-name': database.title
          };

          const filename = TemplateEngine.processTemplate(
            config.output.structure.pages.pattern,
            variables
          );
          // Use the configured directory or no subdirectory if empty
          const pageDirectory = config.output.structure.pages.directory;
          const filePath = pageDirectory
            ? join(outputDir, pageDirectory, filename)
            : join(outputDir, filename);

          registryBuilder.addPage(fullPage, filePath, database.id);
          pagesWithPaths.push({ page: fullPage, filePath });

        } catch (error) {
          // Silent error handling
          this.reporter.reportPageProcessingError(index, database.pages.length, error);
          continue;
        }
      }

      effectiveLinkRegistry = registryBuilder.buildRegistry();
    } else {
      // If link registry is provided, we still need to extract full page content
      for (const [index, databasePage] of database.pages.entries()) {
        try {
          // Silent extraction

          // Extract the full page content from the database page URL
          const fullPage = await this.pageService.extractPageFromUrl(databasePage.url);

          const variables: TemplateVariables = {
            title: fullPage.title,
            'page-id': fullPage.id,
            'database-name': database.title
          };

          const filename = TemplateEngine.processTemplate(
            config.output.structure.pages.pattern,
            variables
          );
          // Use the configured directory or no subdirectory if empty
          const pageDirectory = config.output.structure.pages.directory;
          const filePath = pageDirectory
            ? join(outputDir, pageDirectory, filename)
            : join(outputDir, filename);
          pagesWithPaths.push({ page: fullPage, filePath });

        } catch (error) {
          // Silent error handling
          this.reporter.reportPageProcessingError(index, database.pages.length, error);
          continue;
        }
      }
    }

    // Create link transformer if link configuration exists
    let linkTransformer: LinkTransformer | undefined;
    if (config.links && config.links.strategy !== 'preserve') {
      linkTransformer = new LinkTransformer(effectiveLinkRegistry, config.links, linkOverrideManager);
    }

    // Create basic converter options
    const converterOptions = {
      downloadImages: true,
      downloadFiles: true,
      skipExistingImages: false,
      skipExistingFiles: false,
      downloadAllPages: false
    };

    const converter = this.converterFactory.createConverter(config, converterOptions, linkTransformer);

    // Phase 2: Convert all pages with link transformation
    this.reporter.reportProcessing('Converting pages with link transformation...');

    for (const [index, { page: fullPage, filePath }] of pagesWithPaths.entries()) {
      try {
        this.reporter.reportPageProcessingStart(index, pagesWithPaths.length);

        const convertedResult = await converter.convertPageToMarkdown(fullPage, filePath, converterOptions);
        const markdown = convertedResult.fullDocument;

        // Ensure directory exists
        const dir = join(filePath, '..');
        await fs.mkdir(dir, { recursive: true });

        await fs.writeFile(filePath, markdown, 'utf-8');

        stats.processedCount++;
        stats.totalImages += fullPage.images?.length || 0;
        stats.totalFiles += fullPage.files?.length || 0;

        if (convertedResult.processedPage) {
          const processedImages = convertedResult.processedPage.images || [];
          const pageDownloadedImages = processedImages.filter((img: any) => img.local_path);
          stats.downloadedImages += pageDownloadedImages.length;

          const processedFiles = convertedResult.processedPage.files || [];
          const pageDownloadedFiles = processedFiles.filter((file: any) => file.local_path);
          stats.downloadedFiles += pageDownloadedFiles.length;
        }

        this.reporter.reportPageProcessingSuccess(index, pagesWithPaths.length, fullPage.title);

      } catch (error) {
        this.reporter.reportPageProcessingError(index, pagesWithPaths.length, error);
      }
    }

    this.reporter.reportBatchComplete(stats, database.title, outputDir);

    return stats;
  }
}