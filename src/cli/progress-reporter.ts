export interface ProcessingStats {
  processedCount: number;
  totalImages: number;
  totalFiles: number;
  downloadedImages: number;
  downloadedFiles: number;
}

export class ProgressReporter {
  reportPageProcessingStart(index: number, total: number): void {
    // Silent - progress handled by new Logger system
  }

  reportPageProcessingSuccess(index: number, total: number, title: string): void {
    // Silent - progress handled by new Logger system
  }

  reportPageProcessingError(index: number, total: number, error: unknown): void {
    // Silent - errors handled by new Logger system
  }

  reportBatchStart(count: number, databaseTitle: string): void {
    // Silent - progress handled by new Logger system
  }

  reportBatchComplete(stats: ProcessingStats, databaseTitle: string, outputDir: string): void {
    // Silent - summary handled by new Logger system
  }

  reportSinglePageComplete(title: string, filePath: string, blockCount: number): void {
    // Silent - completion handled by new Logger system
  }

  reportImageStats(totalImages: number, downloadedImages: number): void {
    // Silent - stats handled by new Logger system
  }

  reportFileStats(totalFiles: number, downloadedFiles: number): void {
    // Silent - stats handled by new Logger system
  }

  reportDatabaseExtracted(title: string, pageCount: number): void {
    // Silent - extraction handled by new Logger system
  }

  reportDatabasePagesListed(): void {
    // Silent - listing handled by new Logger system
  }

  reportDatabasePage(index: number, id: string, url: string): void {
    // Silent - page listing handled by new Logger system
  }

  reportDownloadStatus(type: 'images' | 'files', enabled: boolean): void {
    // Silent - status handled by new Logger system
  }

  reportProcessing(message: string): void {
    // Silent - messages handled by new Logger system
  }
}