import { NotionBlock, NotionFile } from '../types/notion';

export class FileManager {
  private processedUrls = new Set<string>();
  private fileCounter = 0;

  reset(): void {
    this.processedUrls.clear();
    this.fileCounter = 0;
  }

  extractFilesFromBlocks(blocks: NotionBlock[]): NotionFile[] {
    const files: NotionFile[] = [];

    for (const block of blocks) {
      // Extract files from current block
      const blockFile = this.createFileFromBlock(block);
      if (blockFile) {
        files.push(blockFile);
      }

      // Recursively process children
      if (block.children && block.children.length > 0) {
        const childFiles = this.extractFilesFromBlocks(block.children);
        files.push(...childFiles);
      }
    }

    return files;
  }

  createFileFromBlock(block: NotionBlock): NotionFile | null {
    if (block.type === 'file') {
      return this.createFileFromFileBlock(block);
    }

    if (block.type === 'embed' && this.isFileEmbed(block)) {
      return this.createFileFromEmbed(block);
    }

    return null;
  }

  private createFileFromFileBlock(block: NotionBlock): NotionFile | null {
    const fileData = block.content;
    let url = '';
    let caption = '';

    if (fileData?.file?.url) {
      url = fileData.file.url;
    } else if (fileData?.external?.url) {
      url = fileData.external.url;
    }

    if (!url || this.processedUrls.has(url)) {
      return null;
    }

    this.processedUrls.add(url);

    if (fileData?.caption) {
      caption = this.extractTextFromRichText(fileData.caption);
    }

    const filename = this.generateFilename(url, fileData?.name || caption);

    return {
      id: block.id,
      original_url: url,
      filename,
      type: 'file',
      caption,
      format: this.getFileFormat(url)
    };
  }

  private createFileFromEmbed(block: NotionBlock): NotionFile | null {
    const embedData = block.content;
    const url = embedData?.url || '';

    if (!url || this.processedUrls.has(url) || !this.isFileEmbed(block)) {
      return null;
    }

    this.processedUrls.add(url);

    const filename = this.generateFilename(url);

    return {
      id: block.id,
      original_url: url,
      filename,
      type: 'embed',
      format: this.getFileFormat(url)
    };
  }

  private isFileEmbed(block: NotionBlock): boolean {
    const url = block.content?.url || '';
    // Check if it's a file URL (has file extension)
    return /\.(pdf|doc|docx|xls|xlsx|ppt|pptx|txt|zip|rar|tar|gz)$/i.test(url);
  }

  private generateFilename(url: string, caption?: string): string {
    this.fileCounter++;

    // Try to extract filename from URL
    let filename = '';
    try {
      const urlPath = new URL(url).pathname;
      const urlFilename = urlPath.split('/').pop() || '';
      if (urlFilename && urlFilename.includes('.')) {
        filename = urlFilename;
      }
    } catch (error) {
      // Fallback if URL parsing fails
    }

    // Use caption if no filename from URL
    if (!filename && caption) {
      const sanitized = caption.replace(/[^a-zA-Z0-9\s.-]/g, '').trim();
      if (sanitized) {
        const extension = this.getFileFormat(url);
        filename = `${sanitized}${extension ? '.' + extension : ''}`;
      }
    }

    // Final fallback
    if (!filename) {
      const extension = this.getFileFormat(url);
      filename = `file-${this.fileCounter}${extension ? '.' + extension : ''}`;
    }

    return filename;
  }

  private getFileFormat(url: string): string {
    try {
      const urlPath = new URL(url).pathname;
      const match = urlPath.match(/\.([a-zA-Z0-9]+)$/);
      return match ? match[1].toLowerCase() : '';
    } catch (error) {
      return '';
    }
  }

  private extractTextFromRichText(richTextArray: any[]): string {
    if (!Array.isArray(richTextArray)) return '';
    return richTextArray.map(item => item?.plain_text || '').join('');
  }

  findFileByOriginalUrl(url: string, files: NotionFile[]): NotionFile | undefined {
    return files.find(file => file.original_url === url);
  }

  getFileLocalPath(url: string, files: NotionFile[], pageId: string): string {
    const file = this.findFileByOriginalUrl(url, files);
    if (file?.local_path) {
      return file.local_path;
    }
    return url; // Return original URL if no local path
  }
}