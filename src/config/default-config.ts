import { Config } from '../types/config';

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
  }
};

export const VALID_TEMPLATE_VARIABLES = [
  'title',
  'page-id',
  'database-name',
  'type',
  'filename',
  'ext',
  'index',
  'date'
];