import { Config, RecursiveConfig } from '../types/config';

export const DEFAULT_CONFIG: Config = {
  output: {
    baseDir: './output',
    structure: {
      pages: {
        pattern: '{title}.md',
        directory: '{database-name}'
      },
      images: {
        pattern: '{type}.{ext}',
        directory: 'images/{page-id}',
        naming: {
          icon: 'icon.{ext}',
          cover: 'cover.{ext}',
          block: 'image-{index}.{ext}'
        }
      },
      files: {
        pattern: '{filename}',
        directory: 'files/{page-id}'
      }
    }
  },
  frontmatter: {
    include: ['title', 'created', 'tags'],
    custom: {},
    dateFormat: 'YYYY-MM-DD',
    booleanFormat: 'string'
  },
  links: {
    strategy: 'preserve',
    internal: {
      format: 'preserve',
      fallback: 'preserve'
    },
    external: {
      preserve: true
    },
    missing: {
      strategy: 'preserve',
      warnMissing: false
    }
  },
  recursive: {
    enabled: false,
    strategy: 'hierarchy',
    maxDepth: 10,
    directoryDepth: 2,
    flattenSeparator: '--',
    pathTemplate: '{parent-path}/{title}.md',
    preservePageOrder: true,
    childPagePrefix: undefined,
    minFilesForDirectory: 2
  }
};

export const DEFAULT_RECURSIVE_CONFIG: RecursiveConfig = {
  enabled: false,
  strategy: 'hierarchy',
  maxDepth: 10,
  directoryDepth: 2,
  flattenSeparator: '--',
  pathTemplate: '{parent-path}/{title}.md',
  preservePageOrder: true,
  childPagePrefix: undefined,
  minFilesForDirectory: 2
};

export const VALID_TEMPLATE_VARIABLES = [
  'title',
  'page-id',
  'database-name',
  'type',
  'filename',
  'ext',
  'index',
  'date',
  'parent-path',
  'hierarchy-level',
  'page-order'
];