export interface NotionBlock {
  id: string;
  type: string;
  content: any;
  children?: NotionBlock[];
}

export interface NotionImage {
  id: string;
  original_url: string;
  local_path?: string;
  filename: string;
  type: 'icon' | 'cover' | 'block';
  format?: string;
}

export interface NotionFile {
  id: string;
  original_url: string;
  local_path?: string;
  filename: string;
  type: 'file' | 'embed';
  caption?: string;
  format?: string;
}

export interface NotionPage {
  id: string;
  title: string;
  url: string;
  created_time: string;
  last_edited_time: string;
  properties: Record<string, any>;
  blocks: NotionBlock[];
  icon?: NotionImage;
  cover?: NotionImage;
  images: NotionImage[];
  files: NotionFile[];
}

export interface NotionDatabase {
  id: string;
  title: string;
  url: string;
  created_time: string;
  last_edited_time: string;
  properties: Record<string, any>;
  pages: NotionDatabasePage[];
}

export interface NotionDatabasePage {
  id: string;
  created_time: string;
  last_edited_time: string;
  properties: Record<string, any>;
  url: string;
}

export type NotionResult = NotionPage | NotionDatabase;