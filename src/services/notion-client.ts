import { Client } from '@notionhq/client';
import { consola } from 'consola';
import { NotionResult } from '../types/notion';
import { NotionPageService } from './notion-page';
import { NotionDatabaseService } from './notion-database';

export class NotionClient {
  private client: Client;
  private pageService: NotionPageService;
  private databaseService: NotionDatabaseService;

  constructor(token: string) {
    this.client = new Client({ auth: token });
    this.pageService = new NotionPageService(this.client);
    this.databaseService = new NotionDatabaseService(this.client);
  }

  async extractFromUrl(url: string): Promise<NotionResult> {
    const id = this.extractIdFromUrl(url);
    consola.info(`🔍 Analyzing Notion URL: ${url}`);
    consola.info(`📝 Extracted ID: ${id}`);

    try {
      consola.info('🔄 Attempting to extract as page...');
      return await this.pageService.extractPageFromUrl(url);
    } catch (error: any) {
      if (error.message && error.message.includes('is a database, not a page')) {
        consola.info('🔄 Page extraction failed - this is a database URL');
        consola.info('🔄 Switching to database extraction...');
        return await this.databaseService.extractDatabaseFromUrl(url);
      }
      consola.error('❌ Failed to extract content from URL');
      throw error;
    }
  }

  private extractIdFromUrl(url: string): string {
    const match = url.match(/([a-f0-9]{32}|[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})/);
    if (!match) {
      throw new Error(`Invalid Notion URL: ${url}`);
    }
    return match[1].replace(/-/g, '');
  }
}