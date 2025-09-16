import { promises as fs } from 'fs';
import { join } from 'path';
import { NotionPage } from '../types/notion';
import { CLIOptions } from '../cli/argument-parser';
import { ProgressReporter } from '../cli/progress-reporter';
import { ConverterFactory } from './converter-factory';
import { sanitizeFilename } from '../utils/file-utils';

export interface PageProcessingResult {
  totalImages: number;
  totalFiles: number;
  downloadedImages: number;
  downloadedFiles: number;
}

export class PageProcessor {
  private reporter: ProgressReporter;
  private converterFactory: ConverterFactory;

  constructor(reporter: ProgressReporter) {
    this.reporter = reporter;
    this.converterFactory = new ConverterFactory(reporter);
  }

  async processPage(page: NotionPage, outputDir: string, options: CLIOptions): Promise<PageProcessingResult> {
    const converter = this.converterFactory.createConverter(outputDir, options);
    const converterOptions = this.converterFactory.createConverterOptions(outputDir, options);

    const convertedResult = await converter.convertPageToMarkdown(page, undefined, converterOptions);
    const markdown = convertedResult.fullDocument;

    const filename = sanitizeFilename(page.title) + '.md';
    const filePath = join(outputDir, filename);

    await fs.writeFile(filePath, markdown, 'utf-8');

    this.reporter.reportSinglePageComplete(page.title, filePath, page.blocks.length);

    const totalImages = page.images?.length || 0;
    const totalFiles = page.files?.length || 0;

    let downloadedImages = 0;
    let downloadedFiles = 0;

    if (options.downloadImages && convertedResult.processedPage) {
      const processedImages = convertedResult.processedPage.images || [];
      downloadedImages = processedImages.filter((img: any) => img.local_path).length;
    }

    if (options.downloadFiles && convertedResult.processedPage) {
      const processedFiles = convertedResult.processedPage.files || [];
      downloadedFiles = processedFiles.filter((file: any) => file.local_path).length;
    }

    this.reporter.reportImageStats(totalImages, downloadedImages, options);
    this.reporter.reportFileStats(totalFiles, downloadedFiles, options);

    return {
      totalImages,
      totalFiles,
      downloadedImages,
      downloadedFiles
    };
  }
}