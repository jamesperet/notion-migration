import { Client } from '@notionhq/client';
import { NotionPage, NotionBlock, NotionImage, NotionFile } from '../types/notion';
import { RecursiveConfig } from '../types/config';
import { ImageManager } from '../utils/image-manager';
import { FileManager } from '../utils/file-manager';
import { ChildPageDiscoveryService, DiscoveredChildPage, DiscoveryProgressCallback } from './child-page-discovery';

export class NotionPageService {
  private imageManager: ImageManager;
  private fileManager: FileManager;
  private childPageDiscovery: ChildPageDiscoveryService;

  constructor(private client: Client) {
    this.imageManager = new ImageManager();
    this.fileManager = new FileManager();
    this.childPageDiscovery = new ChildPageDiscoveryService(client);
  }

  async extractPageFromUrl(url: string): Promise<NotionPage> {
    const pageId = this.extractPageIdFromUrl(url);

    // Reset managers for new page
    this.imageManager.reset();
    this.fileManager.reset();

    const [pageDetails, blocks] = await Promise.all([
      this.client.pages.retrieve({ page_id: pageId }),
      this.getAllBlocks(pageId)
    ]);

    if (!('url' in pageDetails)) {
      throw new Error('Failed to retrieve page details');
    }

    // Extract images from blocks
    const blockImages = this.imageManager.extractImagesFromBlocks(blocks);

    // Extract files from blocks
    const blockFiles = this.fileManager.extractFilesFromBlocks(blocks);

    // Extract icon and cover images
    const iconImage = this.extractIconImage(pageDetails, pageId);
    const coverImage = this.extractCoverImage(pageDetails, pageId);

    // Combine all images
    const allImages: NotionImage[] = [...blockImages];
    if (iconImage) allImages.push(iconImage);
    if (coverImage) allImages.push(coverImage);

    const page: NotionPage = {
      id: pageId,
      title: this.extractTitle(pageDetails),
      url: pageDetails.url,
      created_time: pageDetails.created_time,
      last_edited_time: pageDetails.last_edited_time,
      properties: pageDetails.properties,
      blocks: blocks,
      icon: iconImage,
      cover: coverImage,
      images: allImages,
      files: blockFiles
    };


    return page;
  }

  async discoverChildPages(
    pageId: string,
    config: RecursiveConfig,
    progressCallback?: DiscoveryProgressCallback
  ): Promise<DiscoveredChildPage[]> {
    return this.childPageDiscovery.discoverChildPages(pageId, config, '', 0, progressCallback);
  }

  async extractChildPageMetadata(pageId: string): Promise<{
    id: string;
    title: string;
    url: string;
    created_time: string;
    last_edited_time: string;
    properties: any;
  } | null> {
    try {
      const pageDetails = await this.client.pages.retrieve({ page_id: pageId });

      if (!('url' in pageDetails)) {
        return null;
      }

      return {
        id: pageId,
        title: this.extractTitle(pageDetails),
        url: pageDetails.url,
        created_time: pageDetails.created_time,
        last_edited_time: pageDetails.last_edited_time,
        properties: pageDetails.properties
      };
    } catch (error) {
      console.warn(`Failed to extract metadata for child page ${pageId}:`, error);
      return null;
    }
  }

  private extractPageIdFromUrl(url: string): string {
    const match = url.match(/([a-f0-9]{32}|[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})/);
    if (!match) {
      throw new Error(`Invalid Notion URL: ${url}`);
    }
    return match[1].replace(/-/g, '');
  }

  private async getAllBlocks(blockId: string): Promise<NotionBlock[]> {
    const blocks: NotionBlock[] = [];
    let cursor: string | undefined;

    do {
      const response = await this.client.blocks.children.list({
        block_id: blockId,
        start_cursor: cursor,
      });

      for (const block of response.results) {
        if (!('type' in block)) continue;

        const processedBlock: NotionBlock = {
          id: block.id,
          type: block.type,
          content: (block as any)[block.type],
        };

        if ('has_children' in block && block.has_children) {
          // Check if this block type should have its children processed
          const shouldProcessChildren = this.shouldProcessChildBlocks(block.type);

          if (shouldProcessChildren) {
            processedBlock.children = await this.getAllBlocks(block.id);
          }
        }

        blocks.push(processedBlock);
      }

      cursor = response.next_cursor || undefined;
    } while (cursor);

    return blocks;
  }

  private extractTitle(pageDetails: any): string {
    const properties = pageDetails.properties;

    for (const [key, property] of Object.entries(properties)) {
      if ((property as any).type === 'title') {
        const titleArray = (property as any).title;
        if (titleArray && titleArray.length > 0) {
          return titleArray.map((t: any) => t.plain_text).join('');
        }
      }
    }

    return 'Untitled';
  }

  private extractIconImage(pageDetails: any, pageId: string): NotionImage | undefined {
    const iconData = pageDetails.icon;
    if (!iconData) return undefined;

    return this.imageManager.createImageFromIcon(iconData, pageId) || undefined;
  }

  private extractCoverImage(pageDetails: any, pageId: string): NotionImage | undefined {
    const coverData = pageDetails.cover;
    if (!coverData) return undefined;

    return this.imageManager.createImageFromCover(coverData, pageId) || undefined;
  }

  private shouldProcessChildBlocks(blockType: string): boolean {
    // Block types that should NOT have their children processed to prevent cross-page content extraction
    const crossPageBlockTypes = [
      'child_page',      // References to sub-pages
      'link_to_page',    // Links to other pages
      'synced_block',    // Synchronized blocks that may reference other pages
      'child_database'   // Sub-databases
    ];

    // Block types that should have their children processed (normal nested content)
    const safeBlockTypes = [
      'paragraph',
      'heading_1',
      'heading_2',
      'heading_3',
      'bulleted_list_item',
      'numbered_list_item',
      'to_do',
      'toggle',
      'quote',
      'callout',
      'column_list',   // Column lists should process their column children
      'column',        // Columns should process their content children
      'table',
      'table_row'
    ];

    // If it's a known cross-page block type, don't process children
    if (crossPageBlockTypes.includes(blockType)) {
      return false;
    }

    // If it's a known safe block type, process children
    if (safeBlockTypes.includes(blockType)) {
      return true;
    }

    // For unknown block types, be conservative
    return false;
  }
}