import axios from 'axios';
import { promises as fs } from 'fs';
import path from 'path';
import { consola } from 'consola';
import { NotionFile } from '../types/notion';

export class FileDownloader {
  private timeout: number = 30000; // 30 seconds
  private skipExisting: boolean = false;

  constructor(timeout?: number, skipExisting?: boolean) {
    if (timeout) this.timeout = timeout;
    if (skipExisting !== undefined) this.skipExisting = skipExisting;
  }

  async downloadFiles(files: NotionFile[], outputDir: string, pageId: string): Promise<void> {
    if (files.length === 0) return;

    const filesDir = path.join(outputDir, 'files', pageId);
    await this.ensureDirectoryExists(filesDir);

    for (const file of files) {
      try {
        const filePath = path.join(filesDir, file.filename);

        // Update file object with local path (relative to output directory)
        file.local_path = `files/${pageId}/${file.filename}`;

        const success = await this.downloadFile(file.original_url, filePath, file.filename);

        if (!success) {
          consola.warn(`Failed to download: ${file.filename}`);
          // Keep original URL if download fails
          file.local_path = undefined;
        }
      } catch (error) {
        consola.error(`Error downloading file ${file.filename}:`, error);
        file.local_path = undefined;
      }
    }
  }

  private async downloadFile(url: string, filePath: string, filename: string): Promise<boolean> {
    try {
      // Check if file already exists and skip if requested
      if (this.skipExisting) {
        try {
          await fs.access(filePath);
          consola.info(`File already exists, skipping: ${filename}`);
          return true;
        } catch (error) {
          // File doesn't exist, continue with download
        }
      }

      consola.info(`Downloading file: ${filename}`);

      const response = await axios.get(url, {
        responseType: 'stream',
        timeout: this.timeout,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
      });

      const writer = require('fs').createWriteStream(filePath);
      response.data.pipe(writer);

      return new Promise((resolve) => {
        writer.on('finish', () => {
          consola.success(`Downloaded: ${filename}`);
          resolve(true);
        });

        writer.on('error', (error: any) => {
          consola.error(`Failed to write file ${filename}:`, error);
          resolve(false);
        });
      });

    } catch (error) {
      if (axios.isAxiosError(error)) {
        if (error.code === 'ECONNABORTED') {
          consola.warn(`Download timeout for ${filename}`);
        } else if (error.response?.status === 403) {
          consola.warn(`Access denied for ${filename} (403)`);
        } else if (error.response?.status === 404) {
          consola.warn(`File not found ${filename} (404)`);
        } else {
          consola.warn(`Download failed for ${filename}: ${error.message}`);
        }
      } else {
        consola.error(`Unexpected error downloading ${filename}:`, error);
      }
      return false;
    }
  }

  private async ensureDirectoryExists(dirPath: string): Promise<void> {
    try {
      await fs.mkdir(dirPath, { recursive: true });
    } catch (error) {
      if ((error as any).code !== 'EEXIST') {
        throw error;
      }
    }
  }
}