import { promises as fs } from 'fs';
import { join } from 'path';
import { NotionPage } from '../types/notion';
import { ProgressReporter } from '../cli/progress-reporter';
import { ConverterFactory } from './converter-factory';
import { sanitizeFilename } from '../utils/file-utils';
import { Config, TemplateVariables } from '../types/config';
import { TemplateEngine } from '../config/template-engine';
import { LinkRegistryBuilder } from '../services/link-registry';
import { LinkTransformer } from '../services/link-transformer';
import { LinkOverrideManager } from '../services/link-override-manager';
import { LinkRegistry } from '../types/links';
import { DiscoveredChildPage } from '../services/child-page-discovery';
import { HierarchyPathGenerator } from '../services/hierarchy-path-generator';
import { RecursiveConfig } from '../types/config';

export interface PageProcessingResult {
  totalImages: number;
  totalFiles: number;
  downloadedImages: number;
  downloadedFiles: number;
  imagesDownloaded: number;
  filesDownloaded: number;
}

export class PageProcessor {
  private reporter: ProgressReporter;
  private converterFactory: ConverterFactory;

  constructor(reporter?: ProgressReporter) {
    this.reporter = reporter || new ProgressReporter();
    this.converterFactory = new ConverterFactory(this.reporter);
  }

  async processPage(
    page: NotionPage,
    outputDir: string,
    config: Config,
    linkRegistry?: LinkRegistry,
    linkOverrideManager?: LinkOverrideManager,
    databaseName?: string,
    hierarchyContext?: {
      hierarchyLevel: number;
      parentPath: string;
      pageOrder: number;
    },
    recursiveConfig?: RecursiveConfig,
    childPageInfo?: DiscoveredChildPage,
    allChildPages?: DiscoveredChildPage[]
  ): Promise<PageProcessingResult> {
    // Calculate the output path
    let filePath: string;

    if (childPageInfo && recursiveConfig?.enabled) {
      // Use HierarchyPathGenerator for child pages to respect recursive strategy
      const pathGenerator = new HierarchyPathGenerator(recursiveConfig);
      const pageDirectory = config.output.structure.pages.directory;
      const baseDir = pageDirectory
        ? join(outputDir, pageDirectory)
        : outputDir;
      filePath = pathGenerator.generatePath(childPageInfo, baseDir, allChildPages);
    } else {
      // Use standard template processing for root pages
      const variables: TemplateVariables = {
        title: page.title,
        'page-id': page.id,
        'database-name': databaseName,
        'parent-path': hierarchyContext?.parentPath,
        'hierarchy-level': hierarchyContext?.hierarchyLevel,
        'page-order': hierarchyContext?.pageOrder
      };

      const filename = TemplateEngine.processTemplate(
        config.output.structure.pages.pattern,
        variables
      );

      // Use the configured directory or no subdirectory if empty
      const pageDirectory = config.output.structure.pages.directory;
      filePath = pageDirectory
        ? join(outputDir, pageDirectory, filename)
        : join(outputDir, filename);
    }

    // Use provided link registry or create a minimal one for this page
    let effectiveLinkRegistry = linkRegistry;
    if (!effectiveLinkRegistry) {
      const registryBuilder = new LinkRegistryBuilder();
      registryBuilder.addPage(page, filePath, databaseName);
      effectiveLinkRegistry = registryBuilder.buildRegistry();
    }

    // Create link transformer if link configuration exists
    let linkTransformer: LinkTransformer | undefined;
    if (config.links && config.links.strategy !== 'preserve') {
      linkTransformer = new LinkTransformer(effectiveLinkRegistry, config.links, linkOverrideManager);
    }

    // Create basic options for converter (assuming images and files should be downloaded)
    const converterOptions = {
      downloadImages: true,
      downloadFiles: true,
      skipExistingImages: false,
      skipExistingFiles: false
    };

    const converter = this.converterFactory.createConverter(config, converterOptions, linkTransformer);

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

    if (convertedResult.processedPage) {
      const processedImages = convertedResult.processedPage.images || [];
      downloadedImages = processedImages.filter((img: any) => img.local_path).length;

      const processedFiles = convertedResult.processedPage.files || [];
      downloadedFiles = processedFiles.filter((file: any) => file.local_path).length;
    }

    this.reporter.reportImageStats(totalImages, downloadedImages);
    this.reporter.reportFileStats(totalFiles, downloadedFiles);

    return {
      totalImages,
      totalFiles,
      downloadedImages,
      downloadedFiles,
      imagesDownloaded: downloadedImages,
      filesDownloaded: downloadedFiles
    };
  }

  async processChildPage(
    childPageInfo: DiscoveredChildPage,
    outputPath: string,
    config: Config,
    linkRegistry?: LinkRegistry,
    linkOverrideManager?: LinkOverrideManager,
    databaseName?: string
  ): Promise<PageProcessingResult> {
    // This method would need the actual NotionPage content
    // For now, we'll return a placeholder result
    // In a real implementation, you'd need to fetch the full page content first

    return {
      totalImages: 0,
      totalFiles: 0,
      downloadedImages: 0,
      downloadedFiles: 0,
      imagesDownloaded: 0,
      filesDownloaded: 0
    };
  }
}