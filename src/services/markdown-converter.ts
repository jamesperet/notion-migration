import * as yaml from 'js-yaml';
import { NotionPage } from '../types/notion';
import { PageMetadata, MarkdownConversionOptions, ConvertedMarkdown } from '../types/markdown';
import { extractMetadata } from '../utils/metadata-extractor';
import { convertBlocksToMarkdown } from '../utils/markdown-blocks';

export class MarkdownConverter {
  private defaultOptions: MarkdownConversionOptions = {
    includeYamlFrontMatter: true,
    includeNotionUrl: true,
    includeTimestamps: true,
  };

  convertPageToMarkdown(
    page: NotionPage,
    options?: Partial<MarkdownConversionOptions>
  ): ConvertedMarkdown {
    const finalOptions = { ...this.defaultOptions, ...options };

    const metadata = this.extractMetadata(page, finalOptions);
    const frontMatter = this.generateYamlFrontMatter(metadata, finalOptions);
    const content = this.convertBlocksToMarkdown(page.blocks);

    const fullDocument = finalOptions.includeYamlFrontMatter
      ? `${frontMatter}\n\n${content}`
      : content;

    return {
      frontMatter,
      content,
      fullDocument
    };
  }

  extractMetadata(
    page: NotionPage,
    options?: Partial<MarkdownConversionOptions>
  ): PageMetadata {
    return extractMetadata(page, options);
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

  convertBlocksToMarkdown(blocks: any[]): string {
    return convertBlocksToMarkdown(blocks);
  }

  convertPageToMarkdownString(
    page: NotionPage,
    options?: Partial<MarkdownConversionOptions>
  ): string {
    const result = this.convertPageToMarkdown(page, options);
    return result.fullDocument;
  }
}