import { LinkRegistry, PageLinkInfo } from '../types/links';
import { NotionPage, NotionDatabase, NotionResult } from '../types/notion';
import { DiscoveredChildPage } from './child-page-discovery';
import { NotionLinkParser } from '../utils/link-parser';
import path from 'path';

export class LinkRegistryBuilder {
  private registry: LinkRegistry = {};

  addPage(page: NotionPage, outputPath: string, parentDatabase?: string, workflowName?: string): void {
    const linkInfo: PageLinkInfo = {
      id: page.id,
      title: page.title || 'Untitled',
      url: page.url || '',
      outputPath: this.normalizeOutputPath(outputPath),
      type: 'page',
      parentDatabase,
      workflowName
    };

    this.registry[page.id] = linkInfo;
  }

  addDatabase(database: NotionDatabase, outputPath: string, workflowName?: string): void {
    const linkInfo: PageLinkInfo = {
      id: database.id,
      title: database.title || 'Untitled Database',
      url: database.url || '',
      outputPath: this.normalizeOutputPath(outputPath),
      type: 'database',
      workflowName
    };

    this.registry[database.id] = linkInfo;

    // Note: Database pages will be added individually when they are fully loaded
    // The database.pages array contains only partial page information (NotionDatabasePage)
    // Full page information (NotionPage) will be added during the processing phase
  }

  addResult(result: NotionResult, outputPath: string, workflowName?: string): void {
    if ('blocks' in result) {
      // It's a NotionPage
      this.addPage(result, outputPath, undefined, workflowName);
    } else if ('pages' in result) {
      // It's a NotionDatabase
      this.addDatabase(result, outputPath, workflowName);
    }
  }

  addChildPage(
    childPage: DiscoveredChildPage,
    outputPath: string,
    parentDatabase?: string,
    workflowName?: string
  ): void {
    const linkInfo: PageLinkInfo = {
      id: childPage.id,
      title: childPage.title,
      url: childPage.url,
      outputPath: this.normalizeOutputPath(outputPath),
      type: 'page',
      parentDatabase,
      workflowName,
      hierarchyLevel: childPage.hierarchyLevel,
      parentPageId: childPage.parentId,
      pageOrder: childPage.pageOrder
    };

    this.registry[childPage.id] = linkInfo;
  }

  buildRegistry(): LinkRegistry {
    return { ...this.registry };
  }

  findPageByUrl(url: string): PageLinkInfo | null {
    const pageId = NotionLinkParser.extractPageId(url);
    if (!pageId) return null;

    return this.findPageById(pageId);
  }

  findPageById(id: string): PageLinkInfo | null {
    // Try direct lookup first
    if (this.registry[id]) {
      return this.registry[id];
    }

    // Try normalized ID lookup (remove/add hyphens)
    const normalizedId = this.normalizeId(id);
    if (this.registry[normalizedId]) {
      return this.registry[normalizedId];
    }

    // Try without hyphens
    const withoutHyphens = id.replace(/-/g, '');
    for (const [registryId, pageInfo] of Object.entries(this.registry)) {
      if (registryId.replace(/-/g, '') === withoutHyphens) {
        return pageInfo;
      }
    }

    return null;
  }

  getStats(): { pages: number; databases: number; total: number } {
    const pages = Object.values(this.registry).filter(info => info.type === 'page').length;
    const databases = Object.values(this.registry).filter(info => info.type === 'database').length;

    return {
      pages,
      databases,
      total: pages + databases
    };
  }

  findChildPages(parentId: string): PageLinkInfo[] {
    return Object.values(this.registry).filter(
      info => info.parentPageId === parentId
    );
  }

  findParentPage(childId: string): PageLinkInfo | null {
    const child = this.findPageById(childId);
    if (!child || !child.parentPageId) {
      return null;
    }
    return this.findPageById(child.parentPageId);
  }

  clear(): void {
    this.registry = {};
  }

  private normalizeOutputPath(outputPath: string): string {
    // Convert to forward slashes for consistency
    return outputPath.replace(/\\/g, '/');
  }

  private normalizeId(id: string): string {
    // Remove hyphens and convert to lowercase
    const cleanId = id.replace(/-/g, '').toLowerCase();

    // Add hyphens in UUID format if it's 32 chars
    if (cleanId.length === 32) {
      return [
        cleanId.slice(0, 8),
        cleanId.slice(8, 12),
        cleanId.slice(12, 16),
        cleanId.slice(16, 20),
        cleanId.slice(20, 32)
      ].join('-');
    }

    return cleanId;
  }
}