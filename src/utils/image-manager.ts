import { NotionImage, NotionBlock } from '../types/notion';
import { ImageDownloader } from '../services/image-downloader';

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

    const filename = ImageDownloader.generateImageFilename(url, 'block', this.imageCounter);
    const format = ImageDownloader.getImageFormat(url);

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

    const filename = ImageDownloader.generateImageFilename(url, 'icon');
    const format = ImageDownloader.getImageFormat(url);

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

    const filename = ImageDownloader.generateImageFilename(url, 'cover');
    const format = ImageDownloader.getImageFormat(url);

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
}