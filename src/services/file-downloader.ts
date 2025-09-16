import axios from 'axios';
import { promises as fs } from 'fs';
import path from 'path';
import { consola } from 'consola';
import { NotionFile } from '../types/notion';
import { Config, TemplateVariables } from '../types/config';
import { TemplateEngine } from '../config/template-engine';

export interface FileDownloadOptions {
  config: Config;
  skipExisting?: boolean;
  timeout?: number;
}

export class FileDownloader {
  private readonly config: Config;
  private readonly timeout: number;
  private readonly skipExisting: boolean;

  constructor(options: FileDownloadOptions) {
    this.config = options.config;
    this.timeout = options.timeout ?? 30000; // 30 seconds
    this.skipExisting = options.skipExisting ?? false;
  }

  async downloadFiles(files: NotionFile[], pageId: string, pageTitle?: string): Promise<NotionFile[]> {
    if (files.length === 0) return [];

    const results: NotionFile[] = [];

    for (const file of files) {
      try {
        const downloadedFile = await this.downloadFile(file, pageId, pageTitle);
        results.push(downloadedFile);
      } catch (error) {
        consola.error(`Error downloading file ${file.filename}:`, error);
        results.push(file); // Return original file without local_path
      }
    }

    return results;
  }

  async downloadFile(file: NotionFile, pageId: string, pageTitle?: string): Promise<NotionFile> {
    try {
      // Prepare template variables
      const variables: TemplateVariables = {
        'page-id': pageId,
        title: pageTitle,
        filename: file.filename,
        ext: this.getFileExtension(file.filename)
      };

      // Generate filename using template
      const filename = TemplateEngine.processFilename(
        this.config.output.structure.files.pattern,
        variables
      );

      // Generate full path using template
      const fullPath = TemplateEngine.getFullPath(
        this.config.output.baseDir,
        this.config.output.structure.files.directory,
        this.config.output.structure.files.pattern,
        variables
      );

      const localPath = path.resolve(fullPath);

      // Ensure directory exists
      await this.ensureDirectoryExists(path.dirname(localPath));

      // Update file object with local path (relative to output directory)
      const relativePath = this.getRelativePath(localPath);

      // Check if file already exists and skip if requested
      if (this.skipExisting) {
        try {
          await fs.access(localPath);
          consola.info(`File already exists, skipping: ${filename}`);
          return { ...file, local_path: relativePath, filename };
        } catch (error) {
          // File doesn't exist, continue with download
        }
      }

      const success = await this.downloadFileFromUrl(file.original_url, localPath, filename);

      if (!success) {
        consola.warn(`Failed to download: ${filename}`);
        return file; // Return original file without local_path
      }

      return { ...file, local_path: relativePath, filename };

    } catch (error) {
      consola.error(`Error processing file ${file.filename}:`, error);
      return file;
    }
  }

  private async downloadFileFromUrl(url: string, filePath: string, filename: string): Promise<boolean> {
    try {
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

  private getRelativePath(absolutePath: string): string {
    // Convert to relative path from output directory
    const baseDir = path.resolve(this.config.output.baseDir);
    return path.relative(baseDir, absolutePath).replace(/\\/g, '/');
  }

  private getFileExtension(filename: string): string {
    const extension = path.extname(filename);
    return extension ? extension.slice(1) : ''; // Remove the dot
  }
}