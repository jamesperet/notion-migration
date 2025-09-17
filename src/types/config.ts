import { LinkConfig } from './links';

export interface Config {
  output: OutputConfig;
  frontmatter: FrontmatterConfig;
  links?: LinkConfig;
  recursive?: RecursiveConfig;
}

export interface WorkflowConfig {
  globalConfig: GlobalConfig;
  workflows: WorkflowDefinition[];
}

export interface GlobalConfig {
  output: OutputConfig;
  frontmatter?: FrontmatterConfig;
  links?: LinkConfig;
  linkOverrides?: Record<string, LinkOverride>;
  recursive?: RecursiveConfig;
}

export interface WorkflowDefinition {
  name: string;
  url: string;
  directory?: string;
  config?: Partial<Config>;
  recursive?: RecursiveConfig;
}

export interface LinkOverride {
  title: string;
  path: string;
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
  'parent-path'?: string;
  'hierarchy-level'?: number;
  'page-order'?: number;
}

export interface RecursiveConfig {
  enabled: boolean;
  strategy: 'flat' | 'hierarchy' | 'hybrid';
  maxDepth?: number;
  directoryDepth?: number;
  flattenSeparator?: string;
  pathTemplate?: string;
  preservePageOrder?: boolean;
  childPagePrefix?: string;
  minFilesForDirectory?: number;
}