import { ParsedNotionUrl } from '../types/links';

export class NotionLinkParser {
  private static readonly NOTION_URL_PATTERNS = [
    // https://www.notion.so/workspace/page-title-abc123
    /^https:\/\/(?:www\.)?notion\.so\/([^\/]+)\/([^\/\?#]+?)(?:\?[^#]*)?(?:#(.+))?$/,
    // https://notion.so/workspace/page-title-abc123
    /^https:\/\/notion\.so\/([^\/]+)\/([^\/\?#]+?)(?:\?[^#]*)?(?:#(.+))?$/,
    // https://www.notion.so/abc123 or https://notion.so/abc123
    /^https:\/\/(?:www\.)?notion\.so\/([^\/\?#]+?)(?:\?[^#]*)?(?:#(.+))?$/,
    // https://workspace.notion.site/page-title-abc123
    /^https:\/\/([^\.]+)\.notion\.site\/([^\/\?#]+?)(?:\?[^#]*)?(?:#(.+))?$/
  ];

  private static readonly UUID_REGEX = /^[a-f0-9]{32}$|^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;

  static isNotionUrl(url: string): boolean {
    if (!url || typeof url !== 'string') return false;

    return this.NOTION_URL_PATTERNS.some(pattern => pattern.test(url));
  }

  static extractPageId(url: string): string | null {
    if (!this.isNotionUrl(url)) return null;

    for (const pattern of this.NOTION_URL_PATTERNS) {
      const match = url.match(pattern);
      if (match) {
        // For patterns with workspace, page ID is in second capture group
        if (match.length >= 3 && match[2]) {
          const pageIdPart = match[2];
          return this.extractIdFromSlug(pageIdPart);
        }
        // For patterns without workspace, page ID is in first capture group
        if (match[1]) {
          const pageIdPart = match[1];
          return this.extractIdFromSlug(pageIdPart);
        }
      }
    }

    return null;
  }

  static extractWorkspace(url: string): string | null {
    if (!this.isNotionUrl(url)) return null;

    // For workspace.notion.site URLs
    const siteMatch = url.match(/^https:\/\/([^\.]+)\.notion\.site\//);
    if (siteMatch) {
      return siteMatch[1];
    }

    // For notion.so/workspace URLs
    const workspaceMatch = url.match(/^https:\/\/(?:www\.)?notion\.so\/([^\/]+)\//);
    if (workspaceMatch) {
      const workspace = workspaceMatch[1];
      // Don't treat direct page IDs as workspaces
      if (this.UUID_REGEX.test(workspace.replace(/-/g, ''))) {
        return null;
      }
      return workspace;
    }

    return null;
  }

  static parseNotionUrl(url: string): ParsedNotionUrl | null {
    if (!this.isNotionUrl(url)) return null;

    const pageId = this.extractPageId(url);
    if (!pageId) return null;

    const workspace = this.extractWorkspace(url);
    const blockId = this.extractBlockId(url);

    return {
      workspace: workspace || undefined,
      pageId,
      blockId: blockId || undefined,
      type: 'page' // Default to page, will be determined later by registry lookup
    };
  }

  private static extractIdFromSlug(slug: string): string | null {
    if (!slug) return null;

    // Remove any query parameters or fragments
    const cleanSlug = slug.split('?')[0].split('#')[0];

    // Check if it's already a UUID
    if (this.UUID_REGEX.test(cleanSlug.replace(/-/g, ''))) {
      return this.normalizeId(cleanSlug);
    }

    // Extract ID from end of slug (page-title-abc123 -> abc123)
    const parts = cleanSlug.split('-');
    const lastPart = parts[parts.length - 1];

    // Check if last part looks like a Notion ID (32 chars, alphanumeric)
    if (lastPart && /^[a-f0-9]{32}$/i.test(lastPart)) {
      return this.normalizeId(lastPart);
    }

    // Check if last part is a UUID with hyphens
    if (lastPart && this.UUID_REGEX.test(lastPart)) {
      return this.normalizeId(lastPart);
    }

    // Fallback: treat the whole slug as potential ID
    if (this.UUID_REGEX.test(cleanSlug.replace(/-/g, ''))) {
      return this.normalizeId(cleanSlug);
    }

    return null;
  }

  private static extractBlockId(url: string): string | null {
    const hashIndex = url.indexOf('#');
    if (hashIndex === -1) return null;

    const fragment = url.substring(hashIndex + 1);
    if (this.UUID_REGEX.test(fragment.replace(/-/g, ''))) {
      return this.normalizeId(fragment);
    }

    return null;
  }

  private static normalizeId(id: string): string {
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