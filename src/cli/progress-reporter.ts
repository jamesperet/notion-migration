import { consola } from 'consola';
import { CLIOptions } from './argument-parser';

export interface ProcessingStats {
  processedCount: number;
  totalImages: number;
  totalFiles: number;
  downloadedImages: number;
  downloadedFiles: number;
}

export class ProgressReporter {
  reportPageProcessingStart(index: number, total: number): void {
    consola.info(`Processing page ${index + 1}/${total}: Extracting content...`);
  }

  reportPageProcessingSuccess(index: number, total: number, title: string): void {
    consola.success(`✓ Page ${index + 1}/${total}: ${title}`);
  }

  reportPageProcessingError(index: number, total: number, error: unknown): void {
    const message = error instanceof Error ? error.message : 'Unknown error';
    consola.error(`✗ Failed to process page ${index + 1}/${total}: ${message}`);
  }

  reportBatchStart(count: number, databaseTitle: string): void {
    consola.info(`Starting batch processing of ${count} pages from database: ${databaseTitle}`);
  }

  reportBatchComplete(stats: ProcessingStats, databaseTitle: string, outputDir: string, options: CLIOptions): void {
    consola.success(`\nBatch processing completed!`);
    consola.info(`Database: ${databaseTitle}`);
    consola.info(`Pages processed: ${stats.processedCount}/${stats.processedCount}`);
    consola.info(`Output directory: ${outputDir}`);

    if (stats.totalImages > 0) {
      consola.info(`Images found: ${stats.totalImages}`);
      if (options.downloadImages) {
        consola.success(`Images downloaded: ${stats.downloadedImages}/${stats.totalImages}`);
      }
    }

    if (stats.totalFiles > 0) {
      consola.info(`Files found: ${stats.totalFiles}`);
      if (options.downloadFiles) {
        consola.success(`Files downloaded: ${stats.downloadedFiles}/${stats.totalFiles}`);
      }
    }
  }

  reportSinglePageComplete(title: string, filePath: string, blockCount: number): void {
    consola.success(`Markdown file created: ${filePath}`);
    consola.info(`Title: ${title}`);
    consola.info(`Blocks converted: ${blockCount}`);
  }

  reportImageStats(totalImages: number, downloadedImages: number, options: CLIOptions): void {
    if (totalImages > 0) {
      consola.info(`Images found: ${totalImages}`);
      if (options.downloadImages) {
        consola.success(`Images downloaded: ${downloadedImages}/${totalImages}`);
      }
    }
  }

  reportFileStats(totalFiles: number, downloadedFiles: number, options: CLIOptions): void {
    if (totalFiles > 0) {
      consola.info(`Files found: ${totalFiles}`);
      if (options.downloadFiles) {
        consola.success(`Files downloaded: ${downloadedFiles}/${totalFiles}`);
      }
    }
  }

  reportDatabaseExtracted(title: string, pageCount: number): void {
    consola.success(`Database extracted: ${title}`);
    consola.info(`Pages found: ${pageCount}`);
  }

  reportDatabasePagesListed(): void {
    consola.info('Database extraction completed. Use individual page URLs to convert specific pages to markdown.');
    consola.info('Or use --download-all-pages flag to process all pages automatically.');
  }

  reportDatabasePage(index: number, id: string, url: string): void {
    consola.info(`${index + 1}. Page ID: ${id} - URL: ${url}`);
  }

  reportDownloadStatus(type: 'images' | 'files', enabled: boolean): void {
    if (enabled) {
      consola.info(`${type.charAt(0).toUpperCase() + type.slice(1)} downloading enabled`);
    } else {
      consola.info(`${type.charAt(0).toUpperCase() + type.slice(1)} downloading disabled`);
    }
  }

  reportProcessing(message: string): void {
    consola.info(message);
  }
}