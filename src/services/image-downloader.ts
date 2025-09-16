import axios from 'axios';
import * as fs from 'fs/promises';
import { createWriteStream } from 'fs';
import * as path from 'path';
import { consola } from 'consola';
import { NotionImage } from '../types/notion';

export interface ImageDownloadOptions {
  outputDir: string;
  skipExisting?: boolean;
  timeout?: number;
}

export class ImageDownloader {
  private readonly outputDir: string;
  private readonly skipExisting: boolean;
  private readonly timeout: number;

  constructor(options: ImageDownloadOptions) {
    this.outputDir = options.outputDir;
    this.skipExisting = options.skipExisting ?? true;
    this.timeout = options.timeout ?? 30000; // 30 seconds
  }

  async downloadImage(image: NotionImage, pageId: string): Promise<NotionImage> {
    try {
      // Create directory structure
      const imageDir = path.join(this.outputDir, 'images', pageId);
      await this.ensureDirectoryExists(imageDir);

      // Generate local file path
      const localPath = path.join(imageDir, image.filename);

      // Skip if file exists and skipExisting is true
      if (this.skipExisting && await this.fileExists(localPath)) {
        consola.info(`Skipping existing image: ${image.filename}`);
        return { ...image, local_path: this.getRelativePath(localPath) };
      }

      // Download image
      consola.info(`Downloading ${image.type} image: ${image.filename}`);

      const response = await axios({
        method: 'GET',
        url: image.original_url,
        responseType: 'stream',
        timeout: this.timeout,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
      });

      // Save to file
      const writer = createWriteStream(localPath);
      response.data.pipe(writer);

      await new Promise<void>((resolve, reject) => {
        writer.on('finish', () => resolve());
        writer.on('error', reject);
      });

      consola.success(`Downloaded: ${image.filename}`);
      return { ...image, local_path: this.getRelativePath(localPath) };

    } catch (error) {
      consola.error(`Failed to download image ${image.filename}:`, error);
      // Return original image without local_path on failure
      return image;
    }
  }

  async downloadImages(images: NotionImage[], pageId: string): Promise<NotionImage[]> {
    const results: NotionImage[] = [];

    for (const image of images) {
      const downloadedImage = await this.downloadImage(image, pageId);
      results.push(downloadedImage);
    }

    return results;
  }

  private async ensureDirectoryExists(dirPath: string): Promise<void> {
    try {
      await fs.access(dirPath);
    } catch {
      await fs.mkdir(dirPath, { recursive: true });
    }
  }

  private async fileExists(filePath: string): Promise<boolean> {
    try {
      await fs.access(filePath);
      return true;
    } catch {
      return false;
    }
  }

  private getRelativePath(absolutePath: string): string {
    // Convert to relative path from output directory
    return path.relative(this.outputDir, absolutePath).replace(/\\/g, '/');
  }

  static getImageFormat(url: string): string {
    const urlPath = new URL(url).pathname;
    const extension = path.extname(urlPath).toLowerCase();

    switch (extension) {
      case '.jpg':
      case '.jpeg':
        return 'jpg';
      case '.png':
        return 'png';
      case '.gif':
        return 'gif';
      case '.svg':
        return 'svg';
      case '.webp':
        return 'webp';
      default:
        return 'jpg'; // Default fallback
    }
  }

  static generateImageFilename(url: string, type: 'icon' | 'cover' | 'block', index?: number): string {
    const format = ImageDownloader.getImageFormat(url);

    switch (type) {
      case 'icon':
        return `icon.${format}`;
      case 'cover':
        return `cover.${format}`;
      case 'block':
        return `image-${index || 1}.${format}`;
    }
  }
}