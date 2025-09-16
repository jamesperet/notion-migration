import axios from 'axios';
import * as fs from 'fs/promises';
import { createWriteStream } from 'fs';
import * as path from 'path';
import { consola } from 'consola';
import { NotionImage } from '../types/notion';
import { Config, TemplateVariables } from '../types/config';
import { TemplateEngine } from '../config/template-engine';

export interface ImageDownloadOptions {
  config: Config;
  skipExisting?: boolean;
  timeout?: number;
}

export class ImageDownloader {
  private readonly config: Config;
  private readonly skipExisting: boolean;
  private readonly timeout: number;

  constructor(options: ImageDownloadOptions) {
    this.config = options.config;
    this.skipExisting = options.skipExisting ?? true;
    this.timeout = options.timeout ?? 30000; // 30 seconds
  }

  async downloadImage(image: NotionImage, pageId: string, pageTitle?: string): Promise<NotionImage> {
    try {
      // Prepare template variables
      const variables: TemplateVariables = {
        'page-id': pageId,
        title: pageTitle,
        type: image.type,
        ext: this.getImageFormat(image.original_url),
        index: this.getImageIndex(image)
      };

      // Generate filename using template
      const filenameTemplate = this.getFilenameTemplate(image.type);
      const filename = TemplateEngine.processFilename(filenameTemplate, variables);

      // Generate directory path using template
      const fullPath = TemplateEngine.getFullPath(
        this.config.output.baseDir,
        this.config.output.structure.images.directory,
        filenameTemplate,
        variables
      );

      const localPath = path.resolve(fullPath);

      // Ensure directory exists
      await this.ensureDirectoryExists(path.dirname(localPath));

      // Skip if file exists and skipExisting is true
      if (this.skipExisting && await this.fileExists(localPath)) {
        consola.info(`Skipping existing image: ${filename}`);
        return { ...image, local_path: this.getRelativePath(localPath), filename };
      }

      // Download image
      consola.info(`Downloading ${image.type} image: ${filename}`);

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

      consola.success(`Downloaded: ${filename}`);
      return { ...image, local_path: this.getRelativePath(localPath), filename };

    } catch (error) {
      consola.error(`Failed to download image ${image.filename}:`, error);
      // Return original image without local_path on failure
      return image;
    }
  }

  async downloadImages(images: NotionImage[], pageId: string, pageTitle?: string): Promise<NotionImage[]> {
    const results: NotionImage[] = [];

    for (const image of images) {
      const downloadedImage = await this.downloadImage(image, pageId, pageTitle);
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
    const baseDir = path.resolve(this.config.output.baseDir);
    return path.relative(baseDir, absolutePath).replace(/\\/g, '/');
  }

  private getFilenameTemplate(imageType: string): string {
    switch (imageType) {
      case 'icon':
        return this.config.output.structure.images.naming.icon;
      case 'cover':
        return this.config.output.structure.images.naming.cover;
      case 'block':
      default:
        return this.config.output.structure.images.naming.block;
    }
  }

  private getImageIndex(image: NotionImage): number {
    // Extract index from filename if it exists, otherwise default to 1
    const match = image.filename.match(/image-(\d+)/);
    return match ? parseInt(match[1], 10) : 1;
  }

  private getImageFormat(url: string): string {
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

}