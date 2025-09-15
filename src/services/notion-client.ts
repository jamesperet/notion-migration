import { Client } from '@notionhq/client';
import { consola } from 'consola';
import { NotionPage, NotionBlock } from '../types/notion';

export class NotionClient {
  private client: Client;

  constructor(token: string) {
    this.client = new Client({ auth: token });
  }

  async extractPageFromUrl(url: string): Promise<NotionPage> {
    const pageId = this.extractPageIdFromUrl(url);
    consola.info(`Extracting page: ${pageId}`);

    const [pageDetails, blocks] = await Promise.all([
      this.client.pages.retrieve({ page_id: pageId }),
      this.getAllBlocks(pageId)
    ]);

    if (!('url' in pageDetails)) {
      throw new Error('Failed to retrieve page details');
    }

    const page: NotionPage = {
      id: pageId,
      title: this.extractTitle(pageDetails),
      url: pageDetails.url,
      created_time: pageDetails.created_time,
      last_edited_time: pageDetails.last_edited_time,
      properties: pageDetails.properties,
      blocks: blocks
    };

    consola.success(`Extracted page: ${page.title}`);
    return page;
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
          processedBlock.children = await this.getAllBlocks(block.id);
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
}