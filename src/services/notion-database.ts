import { Client } from '@notionhq/client';
import { consola } from 'consola';
import { NotionDatabase, NotionDatabasePage } from '../types/notion';

export class NotionDatabaseService {
  constructor(private client: Client) {}

  async extractDatabaseFromUrl(url: string): Promise<NotionDatabase> {
    const databaseId = this.extractDatabaseIdFromUrl(url);
    consola.info(`Extracting database: ${databaseId}`);

    try {
      // First, try to retrieve the database to check permissions
      const databaseDetails = await this.client.databases.retrieve({ database_id: databaseId });

      // Query all pages with pagination
      const allPages: any[] = [];
      let hasMore = true;
      let startCursor: string | undefined;

      while (hasMore) {
        const requestBody: any = {};
        if (startCursor) {
          requestBody.start_cursor = startCursor;
        }

        const queryResponse = await fetch(`https://api.notion.com/v1/databases/${databaseId}/query`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${process.env.NOTION_TOKEN}`,
            'Content-Type': 'application/json',
            'Notion-Version': '2022-06-28'
          },
          body: JSON.stringify(requestBody)
        }).then(response => response.json());

        allPages.push(...(queryResponse as any).results);
        hasMore = (queryResponse as any).has_more;
        startCursor = (queryResponse as any).next_cursor;

        if (hasMore) {
          consola.info(`Fetched ${allPages.length} pages so far...`);
        }
      }

      const pages: NotionDatabasePage[] = allPages.map((page: any) => ({
        id: page.id,
        created_time: page.created_time,
        last_edited_time: page.last_edited_time,
        properties: page.properties,
        url: page.url
      }));

      const database: NotionDatabase = {
        id: databaseId,
        title: this.extractDatabaseTitle(databaseDetails),
        url: (databaseDetails as any).url,
        created_time: (databaseDetails as any).created_time,
        last_edited_time: (databaseDetails as any).last_edited_time,
        properties: (databaseDetails as any).properties,
        pages: pages
      };

      consola.success(`Extracted database: ${database.title} (${pages.length} pages)`);
      return database;
    } catch (error: any) {
      if (error.message && error.message.includes('Make sure the relevant pages and databases are shared with your integration')) {
        throw new Error(`Database not accessible. Please share the database with your Notion integration. Original error: ${error.message}`);
      }
      throw error;
    }
  }

  private extractDatabaseIdFromUrl(url: string): string {
    const match = url.match(/([a-f0-9]{32}|[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})/);
    if (!match) {
      throw new Error(`Invalid Notion URL: ${url}`);
    }
    return match[1].replace(/-/g, '');
  }

  private extractDatabaseTitle(databaseDetails: any): string {
    if (databaseDetails.title && databaseDetails.title.length > 0) {
      return databaseDetails.title.map((t: any) => t.plain_text).join('');
    }
    return 'Untitled Database';
  }
}