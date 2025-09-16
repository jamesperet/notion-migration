export interface PageMetadata {
  title: string;
  id: string;
  url: string;
  created: string;
  updated: string;
  tags?: string[];
  author?: string;
  description?: string;
  [key: string]: any;
}

export interface MarkdownConversionOptions {
  includeYamlFrontMatter: boolean;
  includeNotionUrl: boolean;
  includeTimestamps: boolean;
  customMetadata?: Record<string, any>;
}

export interface ConvertedMarkdown {
  frontMatter: string;
  content: string;
  fullDocument: string;
  processedPage?: any; // Optional processed page with updated image paths
}