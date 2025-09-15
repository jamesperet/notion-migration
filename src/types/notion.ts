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