import { LinkRegistry, PageLinkInfo, LinkTransformResult, LinkConfig } from '../types/links';
import { NotionLinkParser } from '../utils/link-parser';
import { LinkOverrideManager } from './link-override-manager';
import path from 'path';

export class LinkTransformer {
  private transformCache = new Map<string, LinkTransformResult>();
  private missingLinkCallback?: (url: string) => void;

  constructor(
    private registry: LinkRegistry,
    private config: LinkConfig,
    private overrideManager?: LinkOverrideManager
  ) {}

  setMissingLinkCallback(callback: (url: string) => void): void {
    this.missingLinkCallback = callback;
  }

  transformLink(linkText: string, url: string, currentFilePath?: string): LinkTransformResult {
    // Check cache first
    const cacheKey = `${linkText}:${url}:${currentFilePath || ''}`;
    if (this.transformCache.has(cacheKey)) {
      return this.transformCache.get(cacheKey)!;
    }

    const result = this.performTransformation(linkText, url, currentFilePath);
    this.transformCache.set(cacheKey, result);
    return result;
  }

  private performTransformation(linkText: string, url: string, currentFilePath?: string): LinkTransformResult {
    // Check for override first
    if (this.overrideManager) {
      const override = this.overrideManager.applyOverride(url);
      if (override) {
        return {
          originalUrl: url,
          transformedLink: `[${override.title}](${override.path})`,
          linkType: 'internal',
          found: true
        };
      }
    }

    // Check if it's a Notion URL
    if (!NotionLinkParser.isNotionUrl(url)) {
      return this.transformExternalLink(linkText, url);
    }

    // It's a Notion URL, try to find it in registry
    const pageInfo = this.registry ? Object.values(this.registry).find(info =>
      info.url === url || NotionLinkParser.extractPageId(info.url) === NotionLinkParser.extractPageId(url)
    ) : null;

    if (pageInfo) {
      return this.transformInternalLink(linkText, pageInfo, url, currentFilePath);
    } else {
      return this.handleMissingLink(linkText, url);
    }
  }

  private transformInternalLink(linkText: string, pageInfo: PageLinkInfo, originalUrl: string, currentFilePath?: string): LinkTransformResult {
    if (this.config.strategy === 'preserve') {
      return {
        originalUrl,
        transformedLink: `[${linkText}](${originalUrl})`,
        linkType: 'internal',
        found: true
      };
    }

    if (this.config.strategy === 'remove') {
      return {
        originalUrl,
        transformedLink: linkText, // Just text, no link
        linkType: 'internal',
        found: true
      };
    }

    // Transform strategy
    const format = this.config.internal.format;
    let transformedLink: string;

    switch (format) {
      case 'obsidian':
        transformedLink = `[[${pageInfo.title}]]`;
        break;

      case 'relative':
        transformedLink = this.createRelativeLink(linkText, pageInfo, currentFilePath);
        break;

      case 'absolute':
        transformedLink = `[${linkText}](${pageInfo.outputPath})`;
        break;

      case 'custom':
        transformedLink = this.applyCustomPattern(linkText, pageInfo, currentFilePath);
        break;

      case 'preserve':
        transformedLink = `[${linkText}](${originalUrl})`;
        break;

      default:
        transformedLink = `[${linkText}](${originalUrl})`;
        break;
    }

    return {
      originalUrl,
      transformedLink,
      linkType: 'internal',
      found: true
    };
  }

  private transformExternalLink(linkText: string, url: string): LinkTransformResult {
    if (this.config.external.preserve) {
      return {
        originalUrl: url,
        transformedLink: `[${linkText}](${url})`,
        linkType: 'external',
        found: true
      };
    }

    return {
      originalUrl: url,
      transformedLink: linkText, // Just text, no link
      linkType: 'external',
      found: true
    };
  }

  private handleMissingLink(linkText: string, url: string): LinkTransformResult {
    const missingConfig = this.config.missing;

    // Report missing link if callback is provided
    if (this.missingLinkCallback) {
      this.missingLinkCallback(url);
    }

    if (missingConfig?.warnMissing) {
      console.warn(`Warning: Internal link not found in registry: ${url}`);
    }

    let transformedLink: string;

    switch (missingConfig?.strategy || this.config.internal.fallback) {
      case 'preserve':
        transformedLink = `[${linkText}](${url})`;
        break;
      case 'remove':
        transformedLink = linkText; // Just text
        break;
      case 'text-only':
        transformedLink = linkText; // Just text
        break;
      default:
        transformedLink = `[${linkText}](${url})`; // Preserve by default
        break;
    }

    return {
      originalUrl: url,
      transformedLink,
      linkType: 'internal',
      found: false
    };
  }

  private createRelativeLink(linkText: string, pageInfo: PageLinkInfo, currentFilePath?: string): string {
    if (!currentFilePath) {
      return `[${linkText}](${pageInfo.outputPath})`;
    }

    // Calculate relative path from current file to target file
    const relativePath = this.calculateHierarchyAwareRelativePath(currentFilePath, pageInfo.outputPath);

    return `[${linkText}](${relativePath})`;
  }

  private calculateHierarchyAwareRelativePath(fromPath: string, toPath: string): string {
    // Normalize paths to forward slashes
    const normalizedFromPath = fromPath.replace(/\\/g, '/');
    const normalizedToPath = toPath.replace(/\\/g, '/');

    // Get directory paths
    const fromDir = path.dirname(normalizedFromPath).replace(/\\/g, '/');
    const toDir = path.dirname(normalizedToPath).replace(/\\/g, '/');
    const toFile = path.basename(normalizedToPath);

    // Handle same directory case
    if (fromDir === toDir) {
      return `./${toFile}`;
    }

    // Split paths into segments
    const fromSegments = fromDir.split('/').filter(s => s.length > 0);
    const toSegments = toDir.split('/').filter(s => s.length > 0);

    // Find common ancestor
    let commonLength = 0;
    const minLength = Math.min(fromSegments.length, toSegments.length);

    for (let i = 0; i < minLength; i++) {
      if (fromSegments[i] === toSegments[i]) {
        commonLength++;
      } else {
        break;
      }
    }

    // Calculate how many levels to go up
    const levelsUp = fromSegments.length - commonLength;

    // Calculate path to target
    const pathDown = toSegments.slice(commonLength);

    // Build relative path
    const upPath = '../'.repeat(levelsUp);
    const downPath = pathDown.length > 0 ? pathDown.join('/') + '/' : '';

    return `${upPath}${downPath}${toFile}`;
  }

  private applyCustomPattern(linkText: string, pageInfo: PageLinkInfo, currentFilePath?: string): string {
    let pattern = this.config.internal.pattern || '[{title}]({relative-path})';

    // Replace basic placeholders
    pattern = pattern.replace(/\{title\}/g, pageInfo.title);
    pattern = pattern.replace(/\{text\}/g, linkText);
    pattern = pattern.replace(/\{id\}/g, pageInfo.id);

    // Replace hierarchy-specific placeholders
    if (pageInfo.hierarchyLevel !== undefined) {
      pattern = pattern.replace(/\{hierarchy-level\}/g, pageInfo.hierarchyLevel.toString());
    }
    if (pageInfo.pageOrder !== undefined) {
      pattern = pattern.replace(/\{page-order\}/g, pageInfo.pageOrder.toString());
    }
    if (pageInfo.parentPageId) {
      pattern = pattern.replace(/\{parent-id\}/g, pageInfo.parentPageId);
    }

    // Handle path placeholders
    if (pattern.includes('{relative-path}')) {
      const relativePath = currentFilePath ?
        this.calculateHierarchyAwareRelativePath(currentFilePath, pageInfo.outputPath) :
        pageInfo.outputPath;
      pattern = pattern.replace(/\{relative-path\}/g, relativePath);
    }

    if (pattern.includes('{absolute-path}')) {
      pattern = pattern.replace(/\{absolute-path\}/g, pageInfo.outputPath);
    }

    if (pattern.includes('{path}')) {
      pattern = pattern.replace(/\{path\}/g, pageInfo.outputPath);
    }

    return pattern;
  }

  clearCache(): void {
    this.transformCache.clear();
  }

  getCacheStats(): { size: number; hitRate?: number } {
    return {
      size: this.transformCache.size
    };
  }
}