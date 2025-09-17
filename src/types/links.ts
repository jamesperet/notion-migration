export interface LinkRegistry {
  [notionPageId: string]: PageLinkInfo;
}

export interface PageLinkInfo {
  id: string;
  title: string;
  url: string;
  outputPath: string;
  type: 'page' | 'database';
  parentDatabase?: string;
  workflowName?: string;
  hierarchyLevel?: number;
  parentPageId?: string;
  pageOrder?: number;
}

export interface LinkTransformResult {
  originalUrl: string;
  transformedLink: string;
  linkType: 'internal' | 'external' | 'unknown';
  found: boolean;
}

export interface ParsedNotionUrl {
  workspace?: string;
  pageId: string;
  blockId?: string;
  type: 'page' | 'database';
}

export type LinkStrategy = 'preserve' | 'transform' | 'remove';
export type LinkFormat = 'obsidian' | 'relative' | 'absolute' | 'custom' | 'preserve';

export interface LinkTransformStrategy {
  strategy: LinkStrategy;
  format: LinkFormat;
  pattern: string;
  fallback: 'preserve' | 'remove' | 'text-only';
}

export interface LinkConfig {
  strategy: LinkStrategy;
  internal: {
    format: LinkFormat;
    pattern?: string;
    fallback: 'preserve' | 'remove' | 'text-only';
  };
  external: {
    preserve: boolean;
  };
  missing?: {
    strategy: 'preserve' | 'remove' | 'text-only';
    warnMissing: boolean;
  };
}