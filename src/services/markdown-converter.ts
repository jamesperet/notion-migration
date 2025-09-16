import * as yaml from 'js-yaml';
import { NotionPage, NotionImage, NotionFile } from '../types/notion';
import { PageMetadata, MarkdownConversionOptions, ConvertedMarkdown } from '../types/markdown';
import { extractMetadata } from '../utils/metadata-extractor';
import { convertBlocksToMarkdown } from '../utils/markdown-blocks';
import { ImageDownloader, ImageDownloadOptions } from './image-downloader';
import { FileDownloader, FileDownloadOptions } from './file-downloader';
import { Config } from '../types/config';
import { LinkTransformer } from './link-transformer';

export interface MarkdownConverterOptions {
  downloadImages?: boolean;
  downloadFiles?: boolean;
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
  private linkTransformer?: LinkTransformer;
  private config: Config;

  constructor(config: Config) {
    this.config = config;
  }

  setImageDownloader(options?: { skipExisting?: boolean; timeout?: number }): void {
    this.imageDownloader = new ImageDownloader({
      config: this.config,
      skipExisting: options?.skipExisting ?? true,
      timeout: options?.timeout ?? 30000
    });
  }

  setFileDownloader(options?: { skipExisting?: boolean; timeout?: number }): void {
    this.fileDownloader = new FileDownloader({
      config: this.config,
      skipExisting: options?.skipExisting ?? true,
      timeout: options?.timeout ?? 30000
    });
  }

  setLinkTransformer(linkTransformer: LinkTransformer): void {
    this.linkTransformer = linkTransformer;
  }

  async convertPageToMarkdown(
    page: NotionPage,
    currentFilePath?: string,
    converterOptions?: MarkdownConverterOptions
  ): Promise<ConvertedMarkdown> {
    const finalOptions = { ...this.defaultOptions };

    let processedImages = page.images;
    let processedFiles = page.files;
    let processedPage = { ...page };

    // Download images if requested
    if (converterOptions?.downloadImages && this.imageDownloader) {
      processedImages = await this.imageDownloader.downloadImages(page.images, page.id, page.title);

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
    if (converterOptions?.downloadFiles && this.fileDownloader) {
      processedFiles = await this.fileDownloader.downloadFiles(processedFiles, page.id, page.title);
      processedPage.files = processedFiles;
    }

    const metadata = this.extractMetadata(processedPage, finalOptions, processedImages);
    const frontMatter = this.generateYamlFrontMatter(metadata, finalOptions);
    const blocksContent = this.convertBlocksToMarkdown(processedPage.blocks, processedImages, processedFiles, currentFilePath);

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
    const frontmatterConfig = this.config.frontmatter;

    const yamlData: Record<string, any> = {};

    // Add included fields from configuration
    frontmatterConfig.include.forEach(field => {
      switch (field) {
        case 'title':
          yamlData.title = metadata.title;
          break;
        case 'created':
          if (metadata.created) {
            yamlData.created = this.formatDate(metadata.created, frontmatterConfig.dateFormat);
          }
          break;
        case 'modified':
        case 'updated':
          if (metadata.updated) {
            yamlData.updated = this.formatDate(metadata.updated, frontmatterConfig.dateFormat);
          }
          break;
        case 'tags':
          if (metadata.tags) {
            yamlData.tags = metadata.tags;
          }
          break;
        default:
          // Include any other metadata field that exists
          if (metadata[field] !== undefined && metadata[field] !== null) {
            let value = metadata[field];

            // Format boolean values according to configuration
            if (typeof value === 'boolean' && frontmatterConfig.booleanFormat === 'string') {
              value = value.toString();
            }

            yamlData[field] = value;
          }
          break;
      }
    });

    // Add custom fields from configuration
    Object.entries(frontmatterConfig.custom).forEach(([key, value]) => {
      yamlData[key] = value;
    });

    // Add remaining metadata fields not explicitly included
    Object.keys(metadata).forEach(key => {
      if (!frontmatterConfig.include.includes(key) &&
          !Object.keys(frontmatterConfig.custom).includes(key) &&
          !['id', 'url'].includes(key) &&
          yamlData[key] === undefined) {
        const value = metadata[key];
        if (value !== null && value !== undefined) {
          // Format boolean values according to configuration
          if (typeof value === 'boolean' && frontmatterConfig.booleanFormat === 'string') {
            yamlData[key] = value.toString();
          } else {
            yamlData[key] = value;
          }
        }
      }
    });

    // Add notion url and id if timestamps are included (backward compatibility)
    if (finalOptions.includeNotionUrl) {
      yamlData.notion_url = metadata.url;
      yamlData.notion_id = metadata.id;
    }

    const yamlString = yaml.dump(yamlData, {
      sortKeys: false,
      lineWidth: -1,
    });

    return `---\n${yamlString}---`;
  }

  private formatDate(dateString: string, format?: string): string {
    if (!format || format === 'YYYY-MM-DD') {
      // Default format - just return the date part
      return dateString.split('T')[0];
    }

    // For other formats, you could add date formatting logic here
    // For now, return the original date string
    return dateString;
  }

  convertBlocksToMarkdown(blocks: any[], images?: NotionImage[], files?: NotionFile[], currentFilePath?: string): string {
    return convertBlocksToMarkdown(blocks, 0, images, files, this.linkTransformer, currentFilePath);
  }

  async convertPageToMarkdownString(
    page: NotionPage,
    currentFilePath?: string,
    converterOptions?: MarkdownConverterOptions
  ): Promise<string> {
    const result = await this.convertPageToMarkdown(page, currentFilePath, converterOptions);
    return result.fullDocument;
  }
}