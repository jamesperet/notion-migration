import { LinkConfig } from './links';

export interface Config {
  output: OutputConfig;
  frontmatter: FrontmatterConfig;
  links?: LinkConfig;
}

export interface OutputConfig {
  baseDir: string;
  structure: {
    pages: PathConfig;
    images: ImageConfig;
    files: PathConfig;
  };
}

export interface PathConfig {
  pattern: string;
  directory: string;
  subfolder?: boolean;
}

export interface ImageConfig extends PathConfig {
  naming: {
    icon: string;
    cover: string;
    block: string;
  };
}

export interface FrontmatterConfig {
  include: string[];
  custom: Record<string, any>;
  dateFormat?: string;
  booleanFormat?: 'boolean' | 'string';
}

export interface TemplateVariables {
  title?: string;
  'page-id'?: string;
  'database-name'?: string;
  type?: string;
  filename?: string;
  ext?: string;
  index?: number;
  date?: string;
}