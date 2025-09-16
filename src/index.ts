import dotenv from 'dotenv';
import { consola } from 'consola';
import { promises as fs } from 'fs';
import { join, dirname } from 'path';
import { NotionClient } from './services/notion-client';
import { MarkdownConverter, MarkdownConverterOptions } from './services/markdown-converter';

dotenv.config();

interface CLIOptions {
  downloadImages: boolean;
  downloadFiles: boolean;
  skipExistingImages: boolean;
  skipExistingFiles: boolean;
}

function parseArguments(): { url: string; options: CLIOptions } {
  const args = process.argv.slice(2);

  if (args.length === 0) {
    consola.error('Please provide a Notion page URL as an argument');
    consola.info('Usage: npm run dev <notion-page-url> [options]');
    consola.info('Options:');
    consola.info('  --skip-images      Skip downloading images (faster processing)');
    consola.info('  --skip-files       Skip downloading files/attachments');
    consola.info('  --skip-existing    Skip downloading files that already exist locally');
    process.exit(1);
  }

  const url = args[0];
  const options: CLIOptions = {
    downloadImages: !args.includes('--skip-images'),
    downloadFiles: !args.includes('--skip-files'),
    skipExistingImages: args.includes('--skip-existing'),
    skipExistingFiles: args.includes('--skip-existing')
  };

  return { url, options };
}

async function main() {
  const notionToken = process.env.NOTION_TOKEN;

  if (!notionToken) {
    consola.error('NOTION_TOKEN environment variable is required');
    process.exit(1);
  }

  const { url: pageUrl, options } = parseArguments();

  try {
    const client = new NotionClient(notionToken);
    const result = await client.extractFromUrl(pageUrl);

    const outputDir = join(process.cwd(), 'output');
    await ensureDirectoryExists(outputDir);

    if ('blocks' in result) {
      const converter = new MarkdownConverter();

      // Set up image downloader if downloading images
      if (options.downloadImages) {
        converter.setImageDownloader(outputDir, {
          skipExisting: options.skipExistingImages
        });
        consola.info('Image downloading enabled');
      } else {
        consola.info('Image downloading disabled');
      }

      // Set up file downloader if downloading files
      if (options.downloadFiles) {
        converter.setFileDownloader(outputDir, options.skipExistingFiles);
        consola.info('File downloading enabled');
      } else {
        consola.info('File downloading disabled');
      }

      const converterOptions: MarkdownConverterOptions = {
        downloadImages: options.downloadImages,
        downloadFiles: options.downloadFiles,
        outputDir: outputDir,
        skipExistingImages: options.skipExistingImages,
        skipExistingFiles: options.skipExistingFiles
      };

      const convertedResult = await converter.convertPageToMarkdown(result, undefined, converterOptions);
      const markdown = convertedResult.fullDocument;

      const filename = sanitizeFilename(result.title) + '.md';
      const filePath = join(outputDir, filename);

      await fs.writeFile(filePath, markdown, 'utf-8');

      consola.success(`Markdown file created: ${filePath}`);
      consola.info(`Title: ${result.title}`);
      consola.info(`Blocks converted: ${result.blocks.length}`);

      if (result.images && result.images.length > 0) {
        consola.info(`Images found: ${result.images.length}`);

        if (options.downloadImages && convertedResult.processedPage) {
          const processedImages = convertedResult.processedPage.images || [];
          const downloadedImages = processedImages.filter((img: any) => img.local_path);
          consola.success(`Images downloaded: ${downloadedImages.length}/${result.images.length}`);
        }
      }

      if (result.files && result.files.length > 0) {
        consola.info(`Files found: ${result.files.length}`);

        if (options.downloadFiles && convertedResult.processedPage) {
          const processedFiles = convertedResult.processedPage.files || [];
          const downloadedFiles = processedFiles.filter((file: any) => file.local_path);
          consola.success(`Files downloaded: ${downloadedFiles.length}/${result.files.length}`);
        }
      }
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