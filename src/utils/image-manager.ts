import { NotionImage, NotionBlock } from '../types/notion';
import path from 'path';

export class ImageManager {
  private imageCounter: number = 0;
  private processedUrls: Set<string> = new Set();

  createImageFromBlock(block: NotionBlock, blockIndex: number): NotionImage | null {
    const imageData = block.content;
    let url = '';

    if (imageData?.external?.url) {
      url = imageData.external.url;
    } else if (imageData?.file?.url) {
      url = imageData.file.url;
    }

    if (!url) {
      return null;
    }

    // Skip if we've already processed this URL
    if (this.processedUrls.has(url)) {
      return null;
    }

    this.processedUrls.add(url);
    this.imageCounter++;

    const format = this.getImageFormat(url);
    const filename = this.generateImageFilename(url, 'block', this.imageCounter);

    return {
      id: block.id,
      original_url: url,
      filename,
      type: 'block',
      format
    };
  }

  createImageFromIcon(iconData: any, pageId: string): NotionImage | null {
    let url = '';

    if (iconData?.type === 'file' && iconData?.file?.url) {
      url = iconData.file.url;
    } else if (iconData?.type === 'external' && iconData?.external?.url) {
      url = iconData.external.url;
    } else if (iconData?.type === 'emoji') {
      // Skip emoji icons as they don't need downloading
      return null;
    }

    if (!url) {
      return null;
    }

    const format = this.getImageFormat(url);
    const filename = this.generateImageFilename(url, 'icon');

    return {
      id: `${pageId}-icon`,
      original_url: url,
      filename,
      type: 'icon',
      format
    };
  }

  createImageFromCover(coverData: any, pageId: string): NotionImage | null {
    let url = '';

    if (coverData?.type === 'file' && coverData?.file?.url) {
      url = coverData.file.url;
    } else if (coverData?.type === 'external' && coverData?.external?.url) {
      url = coverData.external.url;
    }

    if (!url) {
      return null;
    }

    const format = this.getImageFormat(url);
    const filename = this.generateImageFilename(url, 'cover');

    return {
      id: `${pageId}-cover`,
      original_url: url,
      filename,
      type: 'cover',
      format
    };
  }

  extractImagesFromBlocks(blocks: NotionBlock[]): NotionImage[] {
    const images: NotionImage[] = [];

    const processBlocks = (blockList: NotionBlock[]) => {
      blockList.forEach((block, index) => {
        if (block.type === 'image') {
          const image = this.createImageFromBlock(block, index);
          if (image) {
            images.push(image);
          }
        }

        // Recursively process child blocks
        if (block.children && block.children.length > 0) {
          processBlocks(block.children);
        }
      });
    };

    processBlocks(blocks);
    return images;
  }

  findImageByOriginalUrl(images: NotionImage[], originalUrl: string): NotionImage | undefined {
    return images.find(img => img.original_url === originalUrl);
  }

  getImageLocalPath(images: NotionImage[], originalUrl: string): string | null {
    const image = this.findImageByOriginalUrl(images, originalUrl);
    return image?.local_path || null;
  }

  reset(): void {
    this.imageCounter = 0;
    this.processedUrls.clear();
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

  private generateImageFilename(url: string, type: 'icon' | 'cover' | 'block', index?: number): string {
    const format = this.getImageFormat(url);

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