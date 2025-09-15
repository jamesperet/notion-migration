export interface NotionBlock {
  id: string;
  type: string;
  content: any;
  children?: NotionBlock[];
}

export interface NotionPage {
  id: string;
  title: string;
  url: string;
  created_time: string;
  last_edited_time: string;
  properties: Record<string, any>;
  blocks: NotionBlock[];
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