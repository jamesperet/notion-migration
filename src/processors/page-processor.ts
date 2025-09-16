import { promises as fs } from 'fs';
import { join } from 'path';
import { NotionPage } from '../types/notion';
import { CLIOptions } from '../cli/argument-parser';
import { ProgressReporter } from '../cli/progress-reporter';
import { ConverterFactory } from './converter-factory';
import { sanitizeFilename } from '../utils/file-utils';
import { Config, TemplateVariables } from '../types/config';
import { TemplateEngine } from '../config/template-engine';
import { LinkRegistryBuilder } from '../services/link-registry';
import { LinkTransformer } from '../services/link-transformer';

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
    // Build link registry for this single page
    const registryBuilder = new LinkRegistryBuilder();

    // Calculate the output path first for registry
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

    registryBuilder.addPage(page, filePath, databaseName);
    const linkRegistry = registryBuilder.buildRegistry();

    // Create link transformer if link configuration exists
    let linkTransformer: LinkTransformer | undefined;
    if (config.links && config.links.strategy !== 'preserve') {
      linkTransformer = new LinkTransformer(linkRegistry, config.links);
    }

    const converter = this.converterFactory.createConverter(config, options, linkTransformer);
    const converterOptions = this.converterFactory.createConverterOptions(options);

    const convertedResult = await converter.convertPageToMarkdown(page, filePath, converterOptions);
    const markdown = convertedResult.fullDocument;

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