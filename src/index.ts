import dotenv from 'dotenv';
import { consola } from 'consola';
import { promises as fs } from 'fs';
import { join, dirname } from 'path';
import { NotionClient } from './services/notion-client';
import { MarkdownConverter } from './services/markdown-converter';

dotenv.config();

async function main() {
  const notionToken = process.env.NOTION_TOKEN;

  if (!notionToken) {
    consola.error('NOTION_TOKEN environment variable is required');
    process.exit(1);
  }

  const pageUrl = process.argv[2];

  if (!pageUrl) {
    consola.error('Please provide a Notion page URL as an argument');
    consola.info('Usage: npm run dev <notion-page-url>');
    process.exit(1);
  }

  try {
    const client = new NotionClient(notionToken);
    const result = await client.extractFromUrl(pageUrl);

    const outputDir = join(process.cwd(), 'output');
    await ensureDirectoryExists(outputDir);

    if ('blocks' in result) {
      const converter = new MarkdownConverter();
      const markdown = converter.convertPageToMarkdownString(result);

      const filename = sanitizeFilename(result.title) + '.md';
      const filePath = join(outputDir, filename);

      await fs.writeFile(filePath, markdown, 'utf-8');

      consola.success(`Markdown file created: ${filePath}`);
      consola.info(`Title: ${result.title}`);
      consola.info(`Blocks converted: ${result.blocks.length}`);
    } else {
      consola.success(`Database extracted: ${result.title}`);
      consola.info(`Pages found: ${result.pages.length}`);
      consola.info('Database extraction completed. Use individual page URLs to convert specific pages to markdown.');

      result.pages.forEach((page, index) => {
        consola.info(`${index + 1}. Page ID: ${page.id} - URL: ${page.url}`);
      });
    }

  } catch (error) {
    consola.error('Failed to extract:', error);
    process.exit(1);
  }
}

async function ensureDirectoryExists(dirPath: string): Promise<void> {
  try {
    await fs.access(dirPath);
  } catch {
    await fs.mkdir(dirPath, { recursive: true });
  }
}

function sanitizeFilename(filename: string): string {
  return filename
    .replace(/[<>:"/\\|?*]/g, '')
    .replace(/\s+/g, '-')
    .toLowerCase()
    .substring(0, 100);
}

main();