import { RecursiveConfig } from '../types/config';
import { DiscoveredChildPage } from './child-page-discovery';
import { TemplateEngine } from '../config/template-engine';

export class HierarchyPathGenerator {
  private templateEngine: TemplateEngine;

  constructor(private config: RecursiveConfig) {
    this.templateEngine = new TemplateEngine();
  }

  generatePath(
    childPage: DiscoveredChildPage,
    baseOutputPath: string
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
        generatedPath = this.generateHierarchyPath(childPage);
        break;
      case 'hybrid':
        generatedPath = this.generateHybridPath(childPage);
        break;
      default:
        generatedPath = this.generateHierarchyPath(childPage);
    }

    // Apply template processing to the generated path
    const processedPath = this.templateEngine.processTemplate(pathTemplate, templateVars);

    // Combine with base output path
    const fullPath = this.combinePaths(baseOutputPath, processedPath);

    return this.normalizePath(fullPath);
  }

  private generateHierarchyPath(childPage: DiscoveredChildPage): string {
    const sanitizedTitle = this.sanitizeForPath(childPage.title);
    const filename = `${sanitizedTitle}.md`;

    if (!childPage.parentPath) {
      return filename;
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

  private generateHybridPath(childPage: DiscoveredChildPage): string {
    const sanitizedTitle = this.sanitizeForPath(childPage.title);
    const maxDirectoryDepth = this.config.directoryDepth || 2;
    const separator = this.config.flattenSeparator || '--';
    const prefix = this.config.childPagePrefix || '';

    if (!childPage.parentPath) {
      return `${prefix}${sanitizedTitle}.md`;
    }

    const pathParts = childPage.parentPath.split('/').filter(part => part.length > 0);

    if (pathParts.length < maxDirectoryDepth) {
      // Use hierarchy structure
      return `${childPage.parentPath}/${prefix}${sanitizedTitle}.md`;
    } else {
      // Use flat structure for deeper levels
      const directoryPart = pathParts.slice(0, maxDirectoryDepth).join('/');
      const flatPart = pathParts.slice(maxDirectoryDepth).join(separator);
      const flatName = flatPart ? `${flatPart}${separator}${sanitizedTitle}` : sanitizedTitle;
      return `${directoryPart}/${prefix}${flatName}.md`;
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