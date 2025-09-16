import { promises as fs } from 'fs';
import { join } from 'path';
import { Client } from '@notionhq/client';
import { NotionDatabase } from '../types/notion';
import { NotionPageService } from '../services/notion-page';
import { CLIOptions } from '../cli/argument-parser';
import { ProgressReporter, ProcessingStats } from '../cli/progress-reporter';
import { ConverterFactory } from './converter-factory';
import { sanitizeFilename, ensureDirectoryExists } from '../utils/file-utils';

export class DatabaseProcessor {
  private reporter: ProgressReporter;
  private converterFactory: ConverterFactory;

  constructor(reporter: ProgressReporter) {
    this.reporter = reporter;
    this.converterFactory = new ConverterFactory(reporter);
  }

  async processDatabasePages(
    database: NotionDatabase,
    options: CLIOptions,
    outputDir: string,
    notionToken: string
  ): Promise<void> {
    const client = new Client({ auth: notionToken });
    const pageService = new NotionPageService(client);

    const databaseDir = join(outputDir, sanitizeFilename(database.title));
    await ensureDirectoryExists(databaseDir);

    const converter = this.converterFactory.createConverter(databaseDir, options);
    const converterOptions = this.converterFactory.createConverterOptions(databaseDir, options);

    const stats: ProcessingStats = {
      processedCount: 0,
      totalImages: 0,
      totalFiles: 0,
      downloadedImages: 0,
      downloadedFiles: 0
    };

    this.reporter.reportBatchStart(database.pages.length, database.title);

    for (const [index, databasePage] of database.pages.entries()) {
      try {
        this.reporter.reportPageProcessingStart(index, database.pages.length);

        const fullPage = await pageService.extractPageFromUrl(databasePage.url);
        const convertedResult = await converter.convertPageToMarkdown(fullPage, undefined, converterOptions);
        const markdown = convertedResult.fullDocument;

        const filename = sanitizeFilename(fullPage.title) + '.md';
        const filePath = join(databaseDir, filename);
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

        this.reporter.reportPageProcessingSuccess(index, database.pages.length, fullPage.title);

      } catch (error) {
        this.reporter.reportPageProcessingError(index, database.pages.length, error);
      }
    }

    this.reporter.reportBatchComplete(stats, database.title, databaseDir, options);
  }
}