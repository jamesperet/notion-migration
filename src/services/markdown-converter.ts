import * as yaml from 'js-yaml';
import { NotionPage, NotionImage, NotionFile } from '../types/notion';
import { PageMetadata, MarkdownConversionOptions, ConvertedMarkdown } from '../types/markdown';
import { extractMetadata } from '../utils/metadata-extractor';
import { convertBlocksToMarkdown } from '../utils/markdown-blocks';
import { ImageDownloader, ImageDownloadOptions } from './image-downloader';
import { FileDownloader } from './file-downloader';

export interface MarkdownConverterOptions {
  downloadImages?: boolean;
  downloadFiles?: boolean;
  outputDir?: string;
  skipExistingImages?: boolean;
  skipExistingFiles?: boolean;
}

export class MarkdownConverter {
  private defaultOptions: MarkdownConversionOptions = {
    includeYamlFrontMatter: true,
    includeNotionUrl: true,
    includeTimestamps: true,
  };

  private imageDownloader?: ImageDownloader;
  private fileDownloader?: FileDownloader;

  setImageDownloader(outputDir: string, options?: Partial<ImageDownloadOptions>): void {
    this.imageDownloader = new ImageDownloader({
      outputDir,
      skipExisting: options?.skipExisting ?? true,
      timeout: options?.timeout ?? 30000
    });
  }

  setFileDownloader(outputDir: string, skipExisting?: boolean): void {
    this.fileDownloader = new FileDownloader(30000, skipExisting ?? true);
  }

  async convertPageToMarkdown(
    page: NotionPage,
    options?: Partial<MarkdownConversionOptions>,
    converterOptions?: MarkdownConverterOptions
  ): Promise<ConvertedMarkdown> {
    const finalOptions = { ...this.defaultOptions, ...options };

    let processedImages = page.images;
    let processedFiles = page.files;
    let processedPage = { ...page };

    // Download images if requested
    if (converterOptions?.downloadImages && this.imageDownloader) {
      processedImages = await this.imageDownloader.downloadImages(page.images, page.id);

      // Update page object with downloaded image paths
      processedPage.images = processedImages;

      // Update icon and cover with local paths
      if (page.icon) {
        const downloadedIcon = processedImages.find(img => img.id === page.icon!.id);
        if (downloadedIcon?.local_path) {
          processedPage.icon = { ...page.icon, local_path: downloadedIcon.local_path };
        }
      }

      if (page.cover) {
        const downloadedCover = processedImages.find(img => img.id === page.cover!.id);
        if (downloadedCover?.local_path) {
          processedPage.cover = { ...page.cover, local_path: downloadedCover.local_path };
        }
      }
    }

    // Download files if requested
    if (converterOptions?.downloadFiles && this.fileDownloader && converterOptions.outputDir) {
      await this.fileDownloader.downloadFiles(processedFiles, converterOptions.outputDir, page.id);
      processedPage.files = processedFiles;
    }

    const metadata = this.extractMetadata(processedPage, finalOptions, processedImages);
    const frontMatter = this.generateYamlFrontMatter(metadata, finalOptions);
    const blocksContent = this.convertBlocksToMarkdown(processedPage.blocks, processedImages, processedFiles);

    // Add page title as H1 if content doesn't start with a heading
    const titleHeading = `# ${processedPage.title.trim()}`;
    const content = blocksContent.trim() ? `${titleHeading}\n\n${blocksContent}` : titleHeading;

    const fullDocument = finalOptions.includeYamlFrontMatter
      ? `${frontMatter}\n\n${content}`
      : content;

    return {
      frontMatter,
      content,
      fullDocument,
      processedPage // Return the updated page object
    };
  }

  extractMetadata(
    page: NotionPage,
    options?: Partial<MarkdownConversionOptions>,
    images?: NotionImage[]
  ): PageMetadata {
    const metadata = extractMetadata(page, options);

    // Add image metadata (icon and cover)
    if (page.icon?.local_path) {
      metadata.icon = page.icon.local_path;
    }
    if (page.cover?.local_path) {
      metadata.cover = page.cover.local_path;
    }

    return metadata;
  }

  generateYamlFrontMatter(
    metadata: PageMetadata,
    options?: Partial<MarkdownConversionOptions>
  ): string {
    const finalOptions = { ...this.defaultOptions, ...options };

    const yamlData: Record<string, any> = {
      title: metadata.title,
    };

    if (finalOptions.includeTimestamps) {
      yamlData.created = metadata.created;
      yamlData.updated = metadata.updated;
    }

    if (finalOptions.includeNotionUrl) {
      yamlData.notion_url = metadata.url;
      yamlData.notion_id = metadata.id;
    }

    Object.keys(metadata).forEach(key => {
      if (!['title', 'id', 'url', 'created', 'updated'].includes(key)) {
        const value = metadata[key];
        if (value !== null && value !== undefined) {
          yamlData[key] = value;
        }
      }
    });

    const yamlString = yaml.dump(yamlData, {
      sortKeys: false,
      lineWidth: -1,
    });

    return `---\n${yamlString}---`;
  }

  convertBlocksToMarkdown(blocks: any[], images?: NotionImage[], files?: NotionFile[]): string {
    return convertBlocksToMarkdown(blocks, 0, images, files);
  }

  async convertPageToMarkdownString(
    page: NotionPage,
    options?: Partial<MarkdownConversionOptions>,
    converterOptions?: MarkdownConverterOptions
  ): Promise<string> {
    const result = await this.convertPageToMarkdown(page, options, converterOptions);
    return result.fullDocument;
  }
}