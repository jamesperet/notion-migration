import { WorkflowConfig, WorkflowDefinition, GlobalConfig, Config, RecursiveConfig } from '../types/config';
import { NotionClient } from './notion-client';
import { LinkRegistryBuilder } from './link-registry';
import { LinkOverrideManager } from './link-override-manager';
import { PageProcessor } from '../processors/page-processor';
import { DatabaseProcessor } from '../processors/database-processor';
import { ProgressReporter } from '../cli/progress-reporter';
import { Logger } from '../cli/logger';
import { NotionPage, NotionDatabase } from '../types/notion';
import { LinkRegistry } from '../types/links';
import { NotionPageService } from './notion-page';
import { HierarchyPathGenerator } from './hierarchy-path-generator';
import { DiscoveredChildPage } from './child-page-discovery';
import { DEFAULT_RECURSIVE_CONFIG } from '../config/default-config';
import path from 'path';
import fs from 'fs/promises';
import chalk from 'chalk';
import figures from 'figures';

export interface WorkflowProcessingResult {
  workflowName: string;
  pagesProcessed: number;
  imagesDownloaded: number;
  filesDownloaded: number;
  errors: string[];
}

export interface MissingLink {
  url: string;
  foundIn: {
    workflowName: string;
    pageTitle: string;
    pageId: string;
  }[];
}

export class WorkflowEngine {
  private globalConfig: GlobalConfig;
  private workflows: WorkflowDefinition[];
  private notionClient: NotionClient;
  private linkRegistryBuilder: LinkRegistryBuilder;
  private linkOverrideManager: LinkOverrideManager;
  private progressReporter: ProgressReporter;
  private logger: Logger;
  private missingLinks: Map<string, MissingLink> = new Map();

  constructor(config: WorkflowConfig) {
    this.globalConfig = config.globalConfig;
    this.workflows = config.workflows;
    this.notionClient = new NotionClient(process.env.NOTION_TOKEN || '');
    this.linkRegistryBuilder = new LinkRegistryBuilder();
    this.linkOverrideManager = new LinkOverrideManager(config.globalConfig.linkOverrides || {});
    this.progressReporter = new ProgressReporter();
    this.logger = new Logger();
  }

  async processAllWorkflows(): Promise<WorkflowProcessingResult[]> {
    // Phase 1: Registry Building
    this.logger.info(chalk.blue('Phase 1: Building Global Link Registry'));
    const registrySpinner = 'registry-building';
    this.logger.createSpinner(registrySpinner, 'Scanning all workflows...');

    try {
      await this.buildGlobalLinkRegistry((workflowName, pageCount) => {
        this.logger.updateSpinner(registrySpinner,
          `Scanning ${workflowName}... (${pageCount} pages found)`);
      });

      const registry = this.linkRegistryBuilder.buildRegistry();
      this.logger.succeedSpinner(registrySpinner,
        `Registry built: ${this.getTotalPages(registry)} pages across ${this.workflows.length} workflows`);
    } catch (error) {
      this.logger.failSpinner(registrySpinner, `Registry building failed: ${error instanceof Error ? error.message : String(error)}`);
      throw error;
    }

    // Phase 2: Content Processing
    this.logger.info(chalk.blue('\nPhase 2: Processing Content'));
    const results: WorkflowProcessingResult[] = [];

    for (let i = 0; i < this.workflows.length; i++) {
      const workflow = this.workflows[i];
      const workflowSpinner = `workflow-${i}`;

      this.logger.createSpinner(workflowSpinner, `Processing workflow "${workflow.name}"...`);

      try {
        const result = await this.processWorkflow(workflow, (progress) => {
          this.logger.updateSpinner(workflowSpinner,
            `${workflow.name}: ${progress.message} (${progress.current}/${progress.total})`);
        });

        this.logger.succeedSpinner(workflowSpinner,
          `${workflow.name}: ${result.pagesProcessed} pages, ${result.imagesDownloaded} images, ${result.filesDownloaded} files`);

        results.push(result);
      } catch (error) {
        this.logger.failSpinner(workflowSpinner, `${workflow.name}: ${error instanceof Error ? error.message : String(error)}`);
        results.push(this.createErrorResult(workflow.name, error instanceof Error ? error : new Error(String(error))));
      }
    }

    // Generate missing links report
    await this.generateMissingLinksReport();

    this.renderWorkflowSummary(results);
    return results;
  }

  private async buildGlobalLinkRegistry(progressCallback?: (workflowName: string, pageCount: number) => void): Promise<void> {

    for (const workflow of this.workflows) {
      try {
        const result = await this.notionClient.extractFromUrl(workflow.url);
        const workflowOutputPath = this.getWorkflowOutputPath(workflow);

        let pageCount = 0;

        if ('blocks' in result) {
          // Single page
          const pageDirectory = this.globalConfig.output.structure.pages.directory;
          const outputPath = pageDirectory
            ? path.join(workflowOutputPath, pageDirectory, `${this.sanitizeFilename(result.title || 'untitled')}.md`)
            : path.join(workflowOutputPath, `${this.sanitizeFilename(result.title || 'untitled')}.md`);
          this.linkRegistryBuilder.addPage(result, outputPath, undefined, workflow.name);
          pageCount = 1;

          // Handle recursive child pages if enabled
          const recursiveConfig = this.getRecursiveConfig(workflow);
          if (recursiveConfig.enabled) {
            const childPageCount = await this.discoverAndRegisterChildPages(
              result,
              workflowOutputPath,
              recursiveConfig,
              workflow.name
            );
            pageCount += childPageCount;
          }
        } else if ('pages' in result) {
          // Database
          const pageDirectory = this.globalConfig.output.structure.pages.directory;
          const dbOutputPath = pageDirectory
            ? path.join(workflowOutputPath, pageDirectory, `${this.sanitizeFilename(result.title || 'untitled-database')}.md`)
            : path.join(workflowOutputPath, `${this.sanitizeFilename(result.title || 'untitled-database')}.md`);
          this.linkRegistryBuilder.addDatabase(result, dbOutputPath, workflow.name);

          // Add individual database pages to registry
          for (const dbPage of result.pages) {
            // Extract title from properties if available
            const title = this.extractTitleFromProperties(dbPage.properties) || `page-${dbPage.id}`;
            const pageOutputPath = pageDirectory
              ? path.join(workflowOutputPath, pageDirectory, `${this.sanitizeFilename(title)}.md`)
              : path.join(workflowOutputPath, `${this.sanitizeFilename(title)}.md`);
            // Create a minimal NotionPage for registry purposes
            const minimalPage: NotionPage = {
              id: dbPage.id,
              title: title,
              url: dbPage.url,
              created_time: dbPage.created_time,
              last_edited_time: dbPage.last_edited_time,
              properties: dbPage.properties,
              blocks: [],
              images: [],
              files: []
            };
            this.linkRegistryBuilder.addPage(minimalPage, pageOutputPath, result.id, workflow.name);
          }
          pageCount = result.pages.length;
        }

        if (progressCallback) {
          progressCallback(workflow.name, pageCount);
        }
      } catch (error) {
        // Silently continue if workflow can't be added to registry
      }
    }

  }

  private async processWorkflow(workflow: WorkflowDefinition, progressCallback?: (progress: {message: string, current: number, total: number}) => void): Promise<WorkflowProcessingResult> {

    const result: WorkflowProcessingResult = {
      workflowName: workflow.name,
      pagesProcessed: 0,
      imagesDownloaded: 0,
      filesDownloaded: 0,
      errors: []
    };

    try {
      const workflowOutputPath = this.getWorkflowOutputPath(workflow);
      await this.ensureDirectoryExists(workflowOutputPath);

      // Create directories based on configuration
      const pageDirectory = this.globalConfig.output.structure.pages.directory;
      if (pageDirectory) {
        await this.ensureDirectoryExists(path.join(workflowOutputPath, pageDirectory));
      }

      const imageDirectory = this.globalConfig.output.structure.images.directory;
      if (imageDirectory) {
        await this.ensureDirectoryExists(path.join(workflowOutputPath, imageDirectory));
      }

      const fileDirectory = this.globalConfig.output.structure.files.directory;
      if (fileDirectory) {
        await this.ensureDirectoryExists(path.join(workflowOutputPath, fileDirectory));
      }

      const notionResult = await this.notionClient.extractFromUrl(workflow.url);
      const workflowConfig = this.mergeConfigs(this.globalConfig, workflow.config);
      const linkRegistry = this.linkRegistryBuilder.buildRegistry();

      if ('blocks' in notionResult) {
        // Single page - check if recursive processing is enabled
        const processor = new PageProcessor();

        if (workflowConfig.recursive?.enabled) {
          // Process with recursive child page discovery
          const recursiveResult = await this.processPageRecursively(
            notionResult,
            workflowOutputPath,
            workflowConfig,
            linkRegistry,
            workflow.name,
            progressCallback
          );

          result.pagesProcessed = recursiveResult.pagesProcessed;
          result.imagesDownloaded = recursiveResult.imagesDownloaded;
          result.filesDownloaded = recursiveResult.filesDownloaded;
        } else {
          // Process single page only
          const pageResult = await processor.processPage(
            notionResult,
            workflowOutputPath,
            workflowConfig,
            linkRegistry,
            this.linkOverrideManager
          );

          result.pagesProcessed = 1;
          result.imagesDownloaded = pageResult.imagesDownloaded;
          result.filesDownloaded = pageResult.filesDownloaded;
        }
      } else if ('pages' in notionResult) {
        // Database
        const processor = new DatabaseProcessor();
        const dbResult = await processor.processDatabasePages(
          notionResult,
          workflowOutputPath,
          workflowConfig,
          linkRegistry,
          this.linkOverrideManager
        );

        result.pagesProcessed = dbResult.processedCount;
        result.imagesDownloaded = dbResult.downloadedImages;
        result.filesDownloaded = dbResult.downloadedFiles;
      }

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      result.errors.push(errorMessage);
    }

    return result;
  }

  private async processPageRecursively(
    rootPage: NotionPage,
    workflowOutputPath: string,
    workflowConfig: Config,
    linkRegistry: LinkRegistry,
    workflowName: string,
    progressCallback?: (progress: {message: string, current: number, total: number}) => void
  ): Promise<{pagesProcessed: number, imagesDownloaded: number, filesDownloaded: number}> {
    const processor = new PageProcessor();
    const notionPageService = new NotionPageService(this.notionClient.getClient());
    const pathGenerator = new HierarchyPathGenerator(workflowConfig.recursive!);

    let totalPagesProcessed = 0;
    let totalImagesDownloaded = 0;
    let totalFilesDownloaded = 0;

    // Discover child pages
    const childPages = await notionPageService.discoverChildPages(
      rootPage.id,
      workflowConfig.recursive!,
      (message: string) => {
        // Update the current processing spinner with progress info
        if (progressCallback) {
          progressCallback({
            message: message,
            current: 0,
            total: 1
          });
        }
      }
    );
    const totalPages = 1 + childPages.length; // root + children

    if (progressCallback) {
      progressCallback({
        message: `Found ${totalPages} pages (1 root + ${childPages.length} children)`,
        current: 0,
        total: totalPages
      });
    }

    // Process root page
    const rootResult = await processor.processPage(
      rootPage,
      workflowOutputPath,
      workflowConfig,
      linkRegistry,
      this.linkOverrideManager
    );
    totalPagesProcessed++;
    totalImagesDownloaded += rootResult.imagesDownloaded;
    totalFilesDownloaded += rootResult.filesDownloaded;

    if (progressCallback) {
      progressCallback({
        message: `Processed root page "${rootPage.title}"`,
        current: totalPagesProcessed,
        total: totalPages
      });
    }

    // Process child pages
    for (const childPageInfo of childPages) {
      try {
        // Extract full child page content using the URL
        const fullChildPage = await notionPageService.extractPageFromUrl(childPageInfo.url);

        if (fullChildPage) {
          // Create hierarchy context for this child page
          const hierarchyContext = {
            hierarchyLevel: childPageInfo.hierarchyLevel,
            parentPath: childPageInfo.parentPath,
            pageOrder: childPageInfo.pageOrder
          };

          const childResult = await processor.processPage(
            fullChildPage,
            workflowOutputPath,
            workflowConfig,
            linkRegistry,
            this.linkOverrideManager,
            undefined, // databaseName
            hierarchyContext,
            workflowConfig.recursive, // recursiveConfig
            childPageInfo, // childPageInfo
            childPages // allChildPages for sibling analysis
          );
          totalPagesProcessed++;
          totalImagesDownloaded += childResult.imagesDownloaded;
          totalFilesDownloaded += childResult.filesDownloaded;

          if (progressCallback) {
            progressCallback({
              message: `Processed "${childPageInfo.title}" (level ${childPageInfo.hierarchyLevel})`,
              current: totalPagesProcessed,
              total: totalPages
            });
          }
        }
      } catch (error) {
        console.warn(`Failed to process child page "${childPageInfo.title}": ${error instanceof Error ? error.message : String(error)}`);
      }
    }

    return {
      pagesProcessed: totalPagesProcessed,
      imagesDownloaded: totalImagesDownloaded,
      filesDownloaded: totalFilesDownloaded
    };
  }

  private async generateMissingLinksReport(): Promise<void> {
    if (this.missingLinks.size === 0) {
      return;
    }

    const reportPath = path.join(this.globalConfig.output.baseDir, 'missing-links.json');
    const missingLinksData = Object.fromEntries(
      Array.from(this.missingLinks.entries()).map(([url, data]) => [url, data])
    );

    try {
      await fs.writeFile(reportPath, JSON.stringify(missingLinksData, null, 2), 'utf-8');
    } catch (error) {
      // Silently fail
    }
  }

  addMissingLink(url: string, workflowName: string, pageTitle: string, pageId: string): void {
    if (!this.missingLinks.has(url)) {
      this.missingLinks.set(url, {
        url,
        foundIn: []
      });
    }

    const missingLink = this.missingLinks.get(url)!;
    missingLink.foundIn.push({
      workflowName,
      pageTitle,
      pageId
    });
  }

  private getWorkflowOutputPath(workflow: WorkflowDefinition): string {
    // Use the workflow's directory override if specified, otherwise use the workflow name
    // Note: empty string "" means no subdirectory (files go to baseDir directly)
    if (workflow.directory !== undefined) {
      return workflow.directory === ''
        ? this.globalConfig.output.baseDir
        : path.join(this.globalConfig.output.baseDir, workflow.directory);
    }

    // Default: use sanitized workflow name as directory
    const directoryName = this.sanitizeFilename(workflow.name);
    return path.join(this.globalConfig.output.baseDir, directoryName);
  }

  private mergeConfigs(globalConfig: GlobalConfig, workflowConfig?: Partial<Config>): Config {
    if (!workflowConfig) {
      return {
        output: globalConfig.output,
        frontmatter: globalConfig.frontmatter || { include: [], custom: {} },
        links: globalConfig.links,
        recursive: globalConfig.recursive
      };
    }

    return {
      output: { ...globalConfig.output, ...workflowConfig.output },
      frontmatter: {
        include: globalConfig.frontmatter?.include || [],
        custom: {
          ...(globalConfig.frontmatter?.custom || {}),
          ...(workflowConfig.frontmatter?.custom || {})
        },
        dateFormat: workflowConfig.frontmatter?.dateFormat || globalConfig.frontmatter?.dateFormat,
        booleanFormat: workflowConfig.frontmatter?.booleanFormat || globalConfig.frontmatter?.booleanFormat
      },
      links: globalConfig.links ? { ...globalConfig.links, ...workflowConfig.links } : workflowConfig.links,
      recursive: workflowConfig.recursive || globalConfig.recursive
    };
  }

  private getRecursiveConfig(workflow: WorkflowDefinition): RecursiveConfig {
    // Workflow-specific recursive config takes precedence
    if (workflow.recursive) {
      return { ...DEFAULT_RECURSIVE_CONFIG, ...workflow.recursive };
    }

    // Then global recursive config
    if (this.globalConfig.recursive) {
      return { ...DEFAULT_RECURSIVE_CONFIG, ...this.globalConfig.recursive };
    }

    // Default to disabled
    return DEFAULT_RECURSIVE_CONFIG;
  }

  private async discoverAndRegisterChildPages(
    rootPage: NotionPage,
    workflowOutputPath: string,
    recursiveConfig: RecursiveConfig,
    workflowName: string
  ): Promise<number> {
    try {
      const notionPageService = new NotionPageService(this.notionClient.getClient());
      const childPages = await notionPageService.discoverChildPages(
        rootPage.id,
        recursiveConfig,
        (message: string) => {
          // Update the spinner with progress info
          const registrySpinner = 'registry-building';
          this.logger.updateSpinner(registrySpinner, `Scanning all workflows... ${message}`);
        }
      );

      if (childPages.length === 0) {
        return 0;
      }

      const pathGenerator = new HierarchyPathGenerator(recursiveConfig);

      for (const childPage of childPages) {
        const pageDirectory = this.globalConfig.output.structure.pages.directory;
        const baseDir = pageDirectory
          ? path.join(workflowOutputPath, pageDirectory)
          : workflowOutputPath;
        const outputPath = pathGenerator.generatePath(childPage, baseDir, childPages);
        this.linkRegistryBuilder.addChildPage(childPage, outputPath, undefined, workflowName);
      }

      return childPages.length;
    } catch (error) {
      console.warn(`Failed to discover child pages for ${rootPage.id}:`, error);
      return 0;
    }
  }

  private extractTitleFromProperties(properties: Record<string, any>): string | null {
    // Look for common title properties
    const titleKeys = ['title', 'Title', 'Name', 'name'];

    for (const key of titleKeys) {
      if (properties[key]) {
        const property = properties[key];
        if (property.title && property.title.length > 0) {
          return property.title[0].plain_text || property.title[0].text?.content || null;
        }
        if (property.rich_text && property.rich_text.length > 0) {
          return property.rich_text[0].plain_text || property.rich_text[0].text?.content || null;
        }
        if (typeof property === 'string') {
          return property;
        }
      }
    }

    return null;
  }

  private sanitizeFilename(filename: string): string {
    return filename
      .replace(/[<>:"/\\|?*]/g, '-')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-+|-+$/g, '')
      .toLowerCase();
  }

  private async ensureDirectoryExists(dirPath: string): Promise<void> {
    try {
      await fs.mkdir(dirPath, { recursive: true });
    } catch (error) {
      // Ignore if directory already exists
    }
  }

  private getTotalPages(registry: LinkRegistry): number {
    return Object.keys(registry).length;
  }

  private createErrorResult(workflowName: string, error: Error): WorkflowProcessingResult {
    return {
      workflowName,
      pagesProcessed: 0,
      imagesDownloaded: 0,
      filesDownloaded: 0,
      errors: [error.message]
    };
  }

  private renderWorkflowSummary(results: WorkflowProcessingResult[]): void {
    this.logger.success('\n' + chalk.green(figures.tick + ' All workflows completed!\n'));

    const totalPages = results.reduce((sum, r) => sum + r.pagesProcessed, 0);
    const totalImages = results.reduce((sum, r) => sum + r.imagesDownloaded, 0);
    const totalFiles = results.reduce((sum, r) => sum + r.filesDownloaded, 0);
    const totalErrors = results.reduce((sum, r) => sum + r.errors.length, 0);

    this.logger.info(chalk.bold('WORKFLOW SUMMARY'));
    this.logger.info(chalk.gray('─'.repeat(50)));

    results.forEach(result => {
      const status = result.errors.length > 0 ?
        chalk.yellow(figures.warning) : chalk.green(figures.tick);

      this.logger.info(`${status} ${chalk.bold(result.workflowName)}`);
      this.logger.info(`   ${chalk.gray('Pages:')} ${result.pagesProcessed}`);
      this.logger.info(`   ${chalk.gray('Images:')} ${result.imagesDownloaded}`);
      this.logger.info(`   ${chalk.gray('Files:')} ${result.filesDownloaded}`);

      if (result.errors.length > 0) {
        this.logger.info(`   ${chalk.red('Errors:')} ${result.errors.length}`);
      }
    });

    this.logger.info(chalk.gray('─'.repeat(50)));
    this.logger.info(`${chalk.bold('TOTALS:')} ${totalPages} pages, ${totalImages} images, ${totalFiles} files`);

    if (totalErrors > 0) {
      this.logger.warning(`${totalErrors} errors occurred (check individual workflow logs)`);
    }
  }
}