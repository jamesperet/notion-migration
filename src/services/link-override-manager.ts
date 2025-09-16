import { LinkOverride } from '../types/config';
import { NotionLinkParser } from '../utils/link-parser';

export interface LinkOverrideResult {
  title: string;
  path: string;
  overridden: boolean;
}

export class LinkOverrideManager {
  private overrides: Map<string, LinkOverride>;

  constructor(overrides: Record<string, LinkOverride> = {}) {
    this.overrides = new Map(Object.entries(overrides));
  }

  applyOverride(url: string): LinkOverrideResult | null {
    const normalizedUrl = this.normalizeUrl(url);

    const override = this.overrides.get(normalizedUrl);
    if (override) {
      return {
        title: override.title,
        path: override.path,
        overridden: true
      };
    }

    return null;
  }

  hasOverride(url: string): boolean {
    const normalizedUrl = this.normalizeUrl(url);
    return this.overrides.has(normalizedUrl);
  }

  getAllOverrides(): Record<string, LinkOverride> {
    return Object.fromEntries(this.overrides);
  }

  addOverride(url: string, override: LinkOverride): void {
    const normalizedUrl = this.normalizeUrl(url);
    this.overrides.set(normalizedUrl, override);
  }

  removeOverride(url: string): boolean {
    const normalizedUrl = this.normalizeUrl(url);
    return this.overrides.delete(normalizedUrl);
  }

  private normalizeUrl(url: string): string {
    if (!NotionLinkParser.isNotionUrl(url)) {
      return url;
    }

    const parsed = NotionLinkParser.parseNotionUrl(url);
    if (parsed && parsed.pageId) {
      return `https://notion.so/${parsed.pageId}`;
    }

    return url;
  }
}