import fs from 'fs';
import path from 'path';
import { Config } from '../types/config';
import { DEFAULT_CONFIG, VALID_TEMPLATE_VARIABLES, DEFAULT_RECURSIVE_CONFIG } from './default-config';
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
      },
      links: {
        strategy: userConfig.links?.strategy ?? DEFAULT_CONFIG.links?.strategy ?? 'preserve',
        internal: {
          format: userConfig.links?.internal?.format ?? DEFAULT_CONFIG.links?.internal?.format ?? 'preserve',
          pattern: userConfig.links?.internal?.pattern ?? DEFAULT_CONFIG.links?.internal?.pattern,
          fallback: userConfig.links?.internal?.fallback ?? DEFAULT_CONFIG.links?.internal?.fallback ?? 'preserve'
        },
        external: {
          preserve: userConfig.links?.external?.preserve ?? DEFAULT_CONFIG.links?.external?.preserve ?? true
        },
        missing: {
          strategy: userConfig.links?.missing?.strategy ?? DEFAULT_CONFIG.links?.missing?.strategy ?? 'preserve',
          warnMissing: userConfig.links?.missing?.warnMissing ?? DEFAULT_CONFIG.links?.missing?.warnMissing ?? false
        }
      },
      recursive: {
        enabled: userConfig.recursive?.enabled ?? DEFAULT_RECURSIVE_CONFIG.enabled,
        strategy: userConfig.recursive?.strategy ?? DEFAULT_RECURSIVE_CONFIG.strategy,
        maxDepth: userConfig.recursive?.maxDepth ?? DEFAULT_RECURSIVE_CONFIG.maxDepth,
        directoryDepth: userConfig.recursive?.directoryDepth ?? DEFAULT_RECURSIVE_CONFIG.directoryDepth,
        flattenSeparator: userConfig.recursive?.flattenSeparator ?? DEFAULT_RECURSIVE_CONFIG.flattenSeparator,
        pathTemplate: userConfig.recursive?.pathTemplate ?? DEFAULT_RECURSIVE_CONFIG.pathTemplate,
        preservePageOrder: userConfig.recursive?.preservePageOrder ?? DEFAULT_RECURSIVE_CONFIG.preservePageOrder,
        childPagePrefix: userConfig.recursive?.childPagePrefix ?? DEFAULT_RECURSIVE_CONFIG.childPagePrefix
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

    // Validate links configuration
    if (config.links) {
      const validStrategies = ['preserve', 'transform', 'remove'];
      if (!validStrategies.includes(config.links.strategy)) {
        throw new Error(`Invalid links strategy: ${config.links.strategy}. Must be one of: ${validStrategies.join(', ')}`);
      }

      const validFormats = ['obsidian', 'relative', 'absolute', 'custom', 'preserve'];
      if (!validFormats.includes(config.links.internal.format)) {
        throw new Error(`Invalid links internal format: ${config.links.internal.format}. Must be one of: ${validFormats.join(', ')}`);
      }

      const validFallbacks = ['preserve', 'remove', 'text-only'];
      if (!validFallbacks.includes(config.links.internal.fallback)) {
        throw new Error(`Invalid links internal fallback: ${config.links.internal.fallback}. Must be one of: ${validFallbacks.join(', ')}`);
      }

      if (config.links.internal.format === 'custom' && !config.links.internal.pattern) {
        throw new Error('Custom link format requires a pattern to be specified');
      }

      if (config.links.missing) {
        const validMissingStrategies = ['preserve', 'remove', 'text-only'];
        if (!validMissingStrategies.includes(config.links.missing.strategy)) {
          throw new Error(`Invalid links missing strategy: ${config.links.missing.strategy}. Must be one of: ${validMissingStrategies.join(', ')}`);
        }
      }
    }

    // Validate recursive configuration
    if (config.recursive) {
      const validStrategies = ['flat', 'hierarchy', 'hybrid'];
      if (!validStrategies.includes(config.recursive.strategy)) {
        throw new Error(`Invalid recursive strategy: ${config.recursive.strategy}. Must be one of: ${validStrategies.join(', ')}`);
      }

      if (config.recursive.maxDepth !== undefined && (config.recursive.maxDepth < 1 || config.recursive.maxDepth > 50)) {
        throw new Error('Recursive maxDepth must be between 1 and 50');
      }

      if (config.recursive.directoryDepth !== undefined && (config.recursive.directoryDepth < 1 || config.recursive.directoryDepth > 10)) {
        throw new Error('Recursive directoryDepth must be between 1 and 10');
      }

      if (config.recursive.pathTemplate) {
        if (!TemplateEngine.validateTemplate(config.recursive.pathTemplate, VALID_TEMPLATE_VARIABLES)) {
          const invalidVars = TemplateEngine.extractVariables(config.recursive.pathTemplate)
            .filter(v => !VALID_TEMPLATE_VARIABLES.includes(v));
          throw new Error(`Invalid template variables in recursive pathTemplate "${config.recursive.pathTemplate}": ${invalidVars.join(', ')}`);
        }
      }

      if (config.recursive.flattenSeparator && config.recursive.flattenSeparator.length === 0) {
        throw new Error('Recursive flattenSeparator cannot be empty when specified');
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
      },
      links: {
        strategy: 'transform',
        internal: {
          format: 'obsidian',
          pattern: '[[{title}]]',
          fallback: 'preserve'
        },
        external: {
          preserve: true
        },
        missing: {
          strategy: 'preserve',
          warnMissing: true
        }
      }
    };

    fs.writeFileSync(outputPath, JSON.stringify(sampleConfig, null, 2));
    console.log(`Sample configuration created at: ${outputPath}`);
  }

  /**
   * Load configuration from file
   */
  async loadFromFile(configPath: string): Promise<Config> {
    return ConfigLoader.loadConfig(configPath);
  }

  /**
   * Get default configuration
   */
  getDefaultConfig(): Config {
    return DEFAULT_CONFIG;
  }

  /**
   * Load workflow configuration from file
   */
  async loadWorkflowFromFile(configPath: string): Promise<any> {
    const absolutePath = path.resolve(configPath);

    if (!fs.existsSync(absolutePath)) {
      throw new Error(`Configuration file not found: ${configPath}`);
    }

    const configContent = fs.readFileSync(absolutePath, 'utf-8');
    return JSON.parse(configContent);
  }
}