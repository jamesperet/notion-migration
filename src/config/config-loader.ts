import fs from 'fs';
import path from 'path';
import { Config } from '../types/config';
import { DEFAULT_CONFIG, VALID_TEMPLATE_VARIABLES } from './default-config';
import { TemplateEngine } from './template-engine';

export class ConfigLoader {
  /**
   * Load configuration from file or use defaults
   */
  static async loadConfig(configPath?: string): Promise<Config> {
    if (!configPath) {
      return DEFAULT_CONFIG;
    }

    try {
      const absolutePath = path.resolve(configPath);

      if (!fs.existsSync(absolutePath)) {
        console.warn(`Configuration file not found: ${configPath}`);
        console.warn('Using default configuration');
        return DEFAULT_CONFIG;
      }

      const configContent = fs.readFileSync(absolutePath, 'utf-8');
      const userConfig = JSON.parse(configContent);

      // Validate and merge with defaults
      const mergedConfig = this.mergeWithDefaults(userConfig);
      this.validateConfig(mergedConfig);

      return mergedConfig;
    } catch (error) {
      console.error(`Error loading configuration from ${configPath}:`);
      console.error(error);
      console.warn('Using default configuration');
      return DEFAULT_CONFIG;
    }
  }

  /**
   * Merge user configuration with defaults
   */
  private static mergeWithDefaults(userConfig: any): Config {
    const config: Config = {
      output: {
        baseDir: userConfig.output?.baseDir ?? DEFAULT_CONFIG.output.baseDir,
        structure: {
          pages: {
            pattern: userConfig.output?.structure?.pages?.pattern ?? DEFAULT_CONFIG.output.structure.pages.pattern,
            directory: userConfig.output?.structure?.pages?.directory ?? DEFAULT_CONFIG.output.structure.pages.directory,
            subfolder: userConfig.output?.structure?.pages?.subfolder ?? DEFAULT_CONFIG.output.structure.pages.subfolder
          },
          images: {
            pattern: userConfig.output?.structure?.images?.pattern ?? DEFAULT_CONFIG.output.structure.images.pattern,
            directory: userConfig.output?.structure?.images?.directory ?? DEFAULT_CONFIG.output.structure.images.directory,
            naming: {
              icon: userConfig.output?.structure?.images?.naming?.icon ?? DEFAULT_CONFIG.output.structure.images.naming.icon,
              cover: userConfig.output?.structure?.images?.naming?.cover ?? DEFAULT_CONFIG.output.structure.images.naming.cover,
              block: userConfig.output?.structure?.images?.naming?.block ?? DEFAULT_CONFIG.output.structure.images.naming.block
            }
          },
          files: {
            pattern: userConfig.output?.structure?.files?.pattern ?? DEFAULT_CONFIG.output.structure.files.pattern,
            directory: userConfig.output?.structure?.files?.directory ?? DEFAULT_CONFIG.output.structure.files.directory,
            subfolder: userConfig.output?.structure?.files?.subfolder ?? DEFAULT_CONFIG.output.structure.files.subfolder
          }
        }
      },
      frontmatter: {
        include: userConfig.frontmatter?.include ?? DEFAULT_CONFIG.frontmatter.include,
        custom: { ...DEFAULT_CONFIG.frontmatter.custom, ...userConfig.frontmatter?.custom },
        dateFormat: userConfig.frontmatter?.dateFormat ?? DEFAULT_CONFIG.frontmatter.dateFormat,
        booleanFormat: userConfig.frontmatter?.booleanFormat ?? DEFAULT_CONFIG.frontmatter.booleanFormat
      }
    };

    return config;
  }

  /**
   * Validate configuration structure and templates
   */
  private static validateConfig(config: Config): void {
    // Validate template variables in patterns
    const templates = [
      config.output.structure.pages.pattern,
      config.output.structure.pages.directory,
      config.output.structure.images.pattern,
      config.output.structure.images.directory,
      config.output.structure.images.naming.icon,
      config.output.structure.images.naming.cover,
      config.output.structure.images.naming.block,
      config.output.structure.files.pattern,
      config.output.structure.files.directory
    ];

    for (const template of templates) {
      if (!TemplateEngine.validateTemplate(template, VALID_TEMPLATE_VARIABLES)) {
        const invalidVars = TemplateEngine.extractVariables(template)
          .filter(v => !VALID_TEMPLATE_VARIABLES.includes(v));
        throw new Error(`Invalid template variables in "${template}": ${invalidVars.join(', ')}`);
      }
    }

    // Validate frontmatter booleanFormat
    if (config.frontmatter.booleanFormat &&
        !['boolean', 'string'].includes(config.frontmatter.booleanFormat)) {
      throw new Error(`Invalid booleanFormat: ${config.frontmatter.booleanFormat}. Must be 'boolean' or 'string'`);
    }

    // Validate that baseDir is not empty
    if (!config.output.baseDir.trim()) {
      throw new Error('Output baseDir cannot be empty');
    }

    // Validate that required patterns are not empty
    const requiredPatterns = [
      { name: 'pages.pattern', value: config.output.structure.pages.pattern },
      { name: 'images.directory', value: config.output.structure.images.directory },
      { name: 'files.pattern', value: config.output.structure.files.pattern },
      { name: 'files.directory', value: config.output.structure.files.directory }
    ];

    for (const { name, value } of requiredPatterns) {
      if (!value.trim()) {
        throw new Error(`Configuration ${name} cannot be empty`);
      }
    }
  }

  /**
   * Create a sample configuration file
   */
  static createSampleConfig(outputPath: string): void {
    const sampleConfig = {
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
        include: ['title', 'created', 'modified', 'tags'],
        custom: {
          status: 'draft',
          author: 'Migration Tool',
          vault: 'obsidian'
        },
        dateFormat: 'YYYY-MM-DD',
        booleanFormat: 'string'
      }
    };

    fs.writeFileSync(outputPath, JSON.stringify(sampleConfig, null, 2));
    console.log(`Sample configuration created at: ${outputPath}`);
  }
}