import { RecursiveConfig } from '../types/config';
import { DiscoveredChildPage } from './child-page-discovery';
import { TemplateEngine } from '../config/template-engine';
import { DirectoryOptimizer } from './directory-optimizer';

export class HierarchyPathGenerator {
  private templateEngine: TemplateEngine;
  private directoryOptimizer: DirectoryOptimizer;

  constructor(private config: RecursiveConfig) {
    this.templateEngine = new TemplateEngine();
    this.directoryOptimizer = new DirectoryOptimizer();
  }

  generatePath(
    childPage: DiscoveredChildPage,
    baseOutputPath: string,
    allSiblings?: DiscoveredChildPage[]
  ): string {
    const pathTemplate = this.config.pathTemplate || '{parent-path}/{title}.md';

    // Build template variables for this child page
    const templateVars = {
      title: this.sanitizeForPath(childPage.title),
      'page-id': childPage.id,
      'parent-path': childPage.parentPath,
      'hierarchy-level': childPage.hierarchyLevel,
      'page-order': childPage.pageOrder,
      type: 'page',
      ext: 'md'
    };

    let generatedPath: string;

    switch (this.config.strategy) {
      case 'flat':
        generatedPath = this.generateFlatPath(childPage);
        break;
      case 'hierarchy':
        generatedPath = this.generateHierarchyPath(childPage, allSiblings);
        break;
      case 'hybrid':
        generatedPath = this.generateHybridPath(childPage, allSiblings);
        break;
      default:
        generatedPath = this.generateHierarchyPath(childPage, allSiblings);
    }

    // The strategy methods handle their own path logic, so just combine with base path
    const fullPath = this.combinePaths(baseOutputPath, generatedPath);

    return this.normalizePath(fullPath);
  }

  private generateHierarchyPath(childPage: DiscoveredChildPage, allSiblings?: DiscoveredChildPage[]): string {
    const sanitizedTitle = this.sanitizeForPath(childPage.title);
    const filename = `${sanitizedTitle}.md`;

    if (!childPage.parentPath) {
      return filename;
    }

    // Check if we should create a directory based on how many files will be in it
    const allChildPages = allSiblings || [];

    const shouldCreateDir = this.directoryOptimizer.shouldCreateDirectoryForChild(
      childPage,
      allChildPages,
      this.config
    );

    if (!shouldCreateDir) {
      // Flatten to parent level by replacing last directory separator with flatten separator
      const pathParts = childPage.parentPath.split('/');
      if (pathParts.length > 1) {
        const parentDir = pathParts.slice(0, -1).join('/');
        const lastDir = pathParts[pathParts.length - 1];
        const separator = this.config.flattenSeparator || '--';
        return `${parentDir}/${lastDir}${separator}${filename}`;
      } else {
        // If no parent path parts, flatten to root level
        const separator = this.config.flattenSeparator || '--';
        return `${childPage.parentPath}${separator}${filename}`;
      }
    }

    return `${childPage.parentPath}/${filename}`;
  }

  private generateFlatPath(childPage: DiscoveredChildPage): string {
    const sanitizedTitle = this.sanitizeForPath(childPage.title);
    const separator = this.config.flattenSeparator || '--';
    const prefix = this.config.childPagePrefix || '';

    if (!childPage.parentPath) {
      return `${prefix}${sanitizedTitle}.md`;
    }

    // Replace directory separators with the flatten separator
    const flatParentPath = childPage.parentPath.replace(/\//g, separator);
    return `${prefix}${flatParentPath}${separator}${sanitizedTitle}.md`;
  }

  private generateHybridPath(childPage: DiscoveredChildPage, allSiblings?: DiscoveredChildPage[]): string {
    const sanitizedTitle = this.sanitizeForPath(childPage.title);
    const maxDirectoryDepth = this.config.directoryDepth || 2;
    const separator = this.config.flattenSeparator || '--';
    const prefix = this.config.childPagePrefix || '';

    if (!childPage.parentPath) {
      return `${prefix}${sanitizedTitle}.md`;
    }

    const pathParts = childPage.parentPath.split('/').filter(part => part.length > 0);

    // Check if we should create a directory based on how many files will be in it
    const allChildPages = allSiblings || [];

    const shouldCreateDir = this.directoryOptimizer.shouldCreateDirectoryForChild(
      childPage,
      allChildPages,
      this.config
    );

    if (pathParts.length < maxDirectoryDepth && shouldCreateDir) {
      // Use hierarchy structure if we have directory depth available and enough files
      return `${childPage.parentPath}/${prefix}${sanitizedTitle}.md`;
    } else {
      // Use flat structure for deeper levels or when not enough files for directory
      if (shouldCreateDir && pathParts.length >= maxDirectoryDepth) {
        // Standard hybrid behavior - keep directory depth but flatten beyond
        const directoryPart = pathParts.slice(0, maxDirectoryDepth).join('/');
        const flatPart = pathParts.slice(maxDirectoryDepth).join(separator);
        const flatName = flatPart ? `${flatPart}${separator}${sanitizedTitle}` : sanitizedTitle;
        return `${directoryPart}/${prefix}${flatName}.md`;
      } else {
        // Not enough files for directory - flatten to parent level
        const parentDir = pathParts.slice(0, -1).join('/');
        const lastDir = pathParts[pathParts.length - 1];
        const flatName = lastDir ? `${lastDir}${separator}${sanitizedTitle}` : sanitizedTitle;
        return parentDir ? `${parentDir}/${prefix}${flatName}.md` : `${prefix}${flatName}.md`;
      }
    }
  }

  private sanitizeForPath(title: string): string {
    return title
      .replace(/[<>:"/\\|?*]/g, '-')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .toLowerCase();
  }

  private combinePaths(...paths: string[]): string {
    return paths
      .filter(path => path.length > 0)
      .join('/')
      .replace(/\/+/g, '/');
  }

  private normalizePath(path: string): string {
    // Normalize path separators and remove duplicates
    return path
      .replace(/\\/g, '/')
      .replace(/\/+/g, '/')
      .replace(/^\//, '');
  }

  // Generate directory path for asset organization
  generateAssetPath(
    childPage: DiscoveredChildPage,
    baseOutputPath: string,
    assetType: 'images' | 'files'
  ): string {
    const pageDir = this.generatePath(childPage, baseOutputPath).replace(/\.md$/, '');

    switch (this.config.strategy) {
      case 'flat':
        // Use page-id for flat strategy to avoid conflicts
        return this.combinePaths(baseOutputPath, assetType, childPage.id);

      case 'hierarchy':
        // Follow page directory structure
        return this.combinePaths(pageDir, assetType);

      case 'hybrid':
        // Combine both approaches based on depth
        const pathParts = pageDir.split('/');
        if (pathParts.length <= (this.config.directoryDepth || 2)) {
          return this.combinePaths(pageDir, assetType);
        } else {
          return this.combinePaths(baseOutputPath, assetType, childPage.id);
        }

      default:
        return this.combinePaths(pageDir, assetType);
    }
  }
}