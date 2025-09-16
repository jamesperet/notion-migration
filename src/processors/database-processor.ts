import { promises as fs } from 'fs';
import { join } from 'path';
import { Client } from '@notionhq/client';
import { NotionDatabase, NotionPage } from '../types/notion';
import { NotionPageService } from '../services/notion-page';
import { CLIOptions } from '../cli/argument-parser';
import { ProgressReporter, ProcessingStats } from '../cli/progress-reporter';
import { ConverterFactory } from './converter-factory';
import { sanitizeFilename, ensureDirectoryExists } from '../utils/file-utils';
import { Config, TemplateVariables } from '../types/config';
import { TemplateEngine } from '../config/template-engine';
import { LinkRegistryBuilder } from '../services/link-registry';
import { LinkTransformer } from '../services/link-transformer';

export class DatabaseProcessor {
  private reporter: ProgressReporter;
  private converterFactory: ConverterFactory;

  constructor(reporter: ProgressReporter) {
    this.reporter = reporter;
    this.converterFactory = new ConverterFactory(reporter);
  }

  async processDatabasePages(
    database: NotionDatabase,
    config: Config,
    options: CLIOptions,
    notionToken: string
  ): Promise<void> {
    const client = new Client({ auth: notionToken });
    const pageService = new NotionPageService(client);

    const stats: ProcessingStats = {
      processedCount: 0,
      totalImages: 0,
      totalFiles: 0,
      downloadedImages: 0,
      downloadedFiles: 0
    };

    this.reporter.reportBatchStart(database.pages.length, database.title);

    // Phase 1: Build link registry by extracting all pages and computing their paths
    const registryBuilder = new LinkRegistryBuilder();
    const pagesWithPaths: Array<{ page: NotionPage; filePath: string }> = [];

    this.reporter.reportProcessing('Building link registry...');

    // Add the database itself to the registry
    const databasePath = TemplateEngine.getFullPath(
      config.output.baseDir,
      config.output.structure.pages.directory,
      config.output.structure.pages.pattern,
      {
        title: database.title,
        'page-id': database.id,
        'database-name': database.title
      }
    );
    registryBuilder.addDatabase(database, databasePath);

    for (const [index, databasePage] of database.pages.entries()) {
      try {
        const fullPage = await pageService.extractPageFromUrl(databasePage.url);

        const variables: TemplateVariables = {
          title: fullPage.title,
          'page-id': fullPage.id,
          'database-name': database.title
        };

        const filePath = TemplateEngine.getFullPath(
          config.output.baseDir,
          config.output.structure.pages.directory,
          config.output.structure.pages.pattern,
          variables
        );

        registryBuilder.addPage(fullPage, filePath, database.id);
        pagesWithPaths.push({ page: fullPage, filePath });

      } catch (error) {
        this.reporter.reportPageProcessingError(index, database.pages.length, error);
        continue;
      }
    }

    const linkRegistry = registryBuilder.buildRegistry();

    // Create link transformer if link configuration exists
    let linkTransformer: LinkTransformer | undefined;
    if (config.links && config.links.strategy !== 'preserve') {
      linkTransformer = new LinkTransformer(linkRegistry, config.links);
    }

    const converter = this.converterFactory.createConverter(config, options, linkTransformer);
    const converterOptions = this.converterFactory.createConverterOptions(options);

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

        if (options.downloadImages && convertedResult.processedPage) {
          const processedImages = convertedResult.processedPage.images || [];
          const pageDownloadedImages = processedImages.filter((img: any) => img.local_path);
          stats.downloadedImages += pageDownloadedImages.length;
        }

        if (options.downloadFiles && convertedResult.processedPage) {
          const processedFiles = convertedResult.processedPage.files || [];
          const pageDownloadedFiles = processedFiles.filter((file: any) => file.local_path);
          stats.downloadedFiles += pageDownloadedFiles.length;
        }

        this.reporter.reportPageProcessingSuccess(index, pagesWithPaths.length, fullPage.title);

      } catch (error) {
        this.reporter.reportPageProcessingError(index, pagesWithPaths.length, error);
      }
    }

    this.reporter.reportBatchComplete(stats, database.title, config.output.baseDir, options);
  }
}