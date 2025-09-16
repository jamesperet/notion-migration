import { promises as fs } from 'fs';
import { join } from 'path';
import { NotionPage } from '../types/notion';
import { CLIOptions } from '../cli/argument-parser';
import { ProgressReporter } from '../cli/progress-reporter';
import { ConverterFactory } from './converter-factory';
import { sanitizeFilename } from '../utils/file-utils';
import { Config, TemplateVariables } from '../types/config';
import { TemplateEngine } from '../config/template-engine';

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

  async processPage(
    page: NotionPage,
    config: Config,
    options: CLIOptions,
    databaseName?: string
  ): Promise<PageProcessingResult> {
    const converter = this.converterFactory.createConverter(config, options);
    const converterOptions = this.converterFactory.createConverterOptions(options);

    const convertedResult = await converter.convertPageToMarkdown(page, undefined, converterOptions);
    const markdown = convertedResult.fullDocument;

    // Use template engine to generate file path
    const variables: TemplateVariables = {
      title: page.title,
      'page-id': page.id,
      'database-name': databaseName
    };

    const filePath = TemplateEngine.getFullPath(
      config.output.baseDir,
      config.output.structure.pages.directory,
      config.output.structure.pages.pattern,
      variables
    );

    // Ensure directory exists
    const dir = join(filePath, '..');
    await fs.mkdir(dir, { recursive: true });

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