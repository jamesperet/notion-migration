import { Client } from '@notionhq/client';
import { RecursiveConfig } from '../types/config';

export interface DiscoveredChildPage {
  id: string;
  title: string;
  url: string;
  parentId: string;
  hierarchyLevel: number;
  pageOrder: number;
  parentPath: string;
  siblingCount?: number;
}

export interface DiscoveryProgressCallback {
  (message: string): void;
}

export class ChildPageDiscoveryService {
  constructor(private client: Client) {}

  async discoverChildPages(
    rootPageId: string,
    config: RecursiveConfig,
    parentPath: string = '',
    currentLevel: number = 0,
    progressCallback?: DiscoveryProgressCallback
  ): Promise<DiscoveredChildPage[]> {
    if (!config.enabled || currentLevel >= (config.maxDepth || 10)) {
      return [];
    }

    const childPages: DiscoveredChildPage[] = [];

    try {
      const childPageIds = await this.extractChildPageIds(rootPageId);

      if (progressCallback) {
        progressCallback(`📄 Found ${childPageIds.length} child pages at level ${currentLevel}`);
      }

      // Process all child pages found
      const limitedChildPageIds = childPageIds;

      for (let i = 0; i < limitedChildPageIds.length; i++) {
        const childId = limitedChildPageIds[i];
        const childTitle = await this.getPageTitle(childId);

        if (!childTitle) continue;

        const childPath = this.calculateChildPath(parentPath, childTitle, config);

        const childPage: DiscoveredChildPage = {
          id: childId,
          title: childTitle,
          url: `https://notion.so/${childId.replace(/-/g, '')}`,
          parentId: rootPageId,
          hierarchyLevel: currentLevel + 1,
          pageOrder: config.preservePageOrder ? i : 0,
          parentPath: childPath,
          siblingCount: limitedChildPageIds.length
        };

        childPages.push(childPage);

        if (progressCallback) {
          progressCallback(`  📑 ${childTitle} (level ${currentLevel + 1})`);
        }

        // Recursively discover nested child pages
        const nestedChildren = await this.discoverChildPages(
          childId,
          config,
          childPath,
          currentLevel + 1,
          progressCallback
        );

        childPages.push(...nestedChildren);
      }
    } catch (error) {
      console.warn(`Failed to discover child pages for ${rootPageId}:`, error);
    }

    return childPages;
  }

  private async extractChildPageIds(pageId: string): Promise<string[]> {
    const childPageIds: string[] = [];
    const processedBlocks = new Set<string>();

    try {
      await this.extractChildPageIdsFromBlock(pageId, childPageIds, processedBlocks, 0);

      // Remove duplicates
      const uniqueChildPageIds = [...new Set(childPageIds)];
      return uniqueChildPageIds;
    } catch (error) {
      console.warn(`Failed to extract child page IDs for ${pageId}:`, error);
      return [];
    }
  }

  private async extractChildPageIdsFromBlock(
    blockId: string,
    childPageIds: string[],
    processedBlocks: Set<string>,
    depth: number
  ): Promise<void> {
    if (processedBlocks.has(blockId) || depth > 5) {
      return; // Prevent infinite recursion
    }
    processedBlocks.add(blockId);

    try {
      const response = await this.client.blocks.children.list({
        block_id: blockId,
        page_size: 100,
      });

      for (const block of response.results) {
        if ('type' in block) {
          if (block.type === 'child_page') {
            childPageIds.push(block.id);
          } else if (block.type === 'link_to_page') {
            const linkContent = (block as any).link_to_page;
            if (linkContent && linkContent.page_id) {
              childPageIds.push(linkContent.page_id);
            }
          } else {
            // Check for notion links in text content
            await this.extractLinksFromTextContent(block, childPageIds, depth);
          }

          // Recursively check blocks that can have children
          if ('has_children' in block && block.has_children) {
            const shouldRecurse = this.shouldRecurseIntoBlock(block.type);
            if (shouldRecurse) {
              await this.extractChildPageIdsFromBlock(block.id, childPageIds, processedBlocks, depth + 1);
            }
          }
        }
      }
    } catch (error) {
      console.warn(`Failed to process block ${blockId}:`, error);
    }
  }

  private async extractLinksFromTextContent(block: any, childPageIds: string[], depth: number): Promise<void> {
    const blockContent = block[block.type];
    if (!blockContent) return;

    // Check rich_text arrays for notion links
    if (blockContent.rich_text && Array.isArray(blockContent.rich_text)) {
      for (const text of blockContent.rich_text) {
        if (text.href && text.href.includes('notion.so')) {
          const pageId = this.extractPageIdFromUrl(text.href);
          if (pageId) {
            childPageIds.push(pageId);
          }
        }
      }
    }

    // Also check nested text arrays (for other block types)
    if (blockContent.text && Array.isArray(blockContent.text)) {
      for (const text of blockContent.text) {
        if (text.href && text.href.includes('notion.so')) {
          const pageId = this.extractPageIdFromUrl(text.href);
          if (pageId) {
            childPageIds.push(pageId);
          }
        }
      }
    }
  }

  private shouldRecurseIntoBlock(blockType: string): boolean {
    const recursiveBlockTypes = [
      'column_list',
      'column',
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
      'table',
      'table_row'
    ];
    return recursiveBlockTypes.includes(blockType);
  }

  private extractPageIdFromUrl(url: string): string | null {
    const match = url.match(/([a-f0-9]{32}|[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})/);
    return match ? match[1].replace(/-/g, '') : null;
  }

  private async getPageTitle(pageId: string): Promise<string | null> {
    try {
      const page = await this.client.pages.retrieve({ page_id: pageId });

      if ('properties' in page && page.properties.title) {
        const titleProperty = page.properties.title;
        if (titleProperty.type === 'title' && titleProperty.title.length > 0) {
          return titleProperty.title[0].plain_text;
        }
      }

      // Fallback: try to get title from page object
      if ('properties' in page) {
        const titleProp = Object.values(page.properties).find(
          (prop) => prop.type === 'title'
        );
        if (titleProp && titleProp.type === 'title' && titleProp.title.length > 0) {
          return titleProp.title[0].plain_text;
        }
      }

      return null;
    } catch (error) {
      console.warn(`Failed to get page title for ${pageId}:`, error);
      return null;
    }
  }

  private calculateChildPath(
    parentPath: string,
    childTitle: string,
    config: RecursiveConfig
  ): string {
    const sanitizedTitle = this.sanitizeTitle(childTitle);
    const prefixedTitle = config.childPagePrefix
      ? `${config.childPagePrefix}${sanitizedTitle}`
      : sanitizedTitle;

    if (!parentPath) {
      return prefixedTitle;
    }

    switch (config.strategy) {
      case 'flat':
        return `${parentPath}${config.flattenSeparator || '--'}${prefixedTitle}`;

      case 'hierarchy':
        return `${parentPath}/${prefixedTitle}`;

      case 'hybrid':
        const pathParts = parentPath.split('/');
        if (pathParts.length >= (config.directoryDepth || 2)) {
          // Use flat naming after reaching directory depth
          return `${parentPath}${config.flattenSeparator || '--'}${prefixedTitle}`;
        } else {
          // Use hierarchy for shallow levels
          return `${parentPath}/${prefixedTitle}`;
        }

      default:
        return `${parentPath}/${prefixedTitle}`;
    }
  }

  private sanitizeTitle(title: string): string {
    return title
      .replace(/[<>:"/\\|?*]/g, '-')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .toLowerCase();
  }
}