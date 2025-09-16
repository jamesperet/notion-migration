import { WorkflowConfig, WorkflowDefinition, GlobalConfig, Config } from '../types/config';
import { NotionClient } from './notion-client';
import { LinkRegistryBuilder } from './link-registry';
import { LinkOverrideManager } from './link-override-manager';
import { PageProcessor } from '../processors/page-processor';
import { DatabaseProcessor } from '../processors/database-processor';
import { ProgressReporter } from '../cli/progress-reporter';
import { NotionPage, NotionDatabase } from '../types/notion';
import { LinkRegistry } from '../types/links';
import path from 'path';
import fs from 'fs/promises';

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
  private missingLinks: Map<string, MissingLink> = new Map();

  constructor(config: WorkflowConfig) {
    this.globalConfig = config.globalConfig;
    this.workflows = config.workflows;
    this.notionClient = new NotionClient(process.env.NOTION_TOKEN || '');
    this.linkRegistryBuilder = new LinkRegistryBuilder();
    this.linkOverrideManager = new LinkOverrideManager(config.globalConfig.linkOverrides || {});
    this.progressReporter = new ProgressReporter();
  }

  async processAllWorkflows(): Promise<WorkflowProcessingResult[]> {
    console.log(`Starting processing of ${this.workflows.length} workflows...`);

    // Pass 1: Build global link registry
    await this.buildGlobalLinkRegistry();

    // Pass 2: Process all workflows with full link context
    const results: WorkflowProcessingResult[] = [];

    for (const workflow of this.workflows) {
      try {
        const result = await this.processWorkflow(workflow);
        results.push(result);
      } catch (error) {
        console.error(`Error processing workflow '${workflow.name}':`, error);
        results.push({
          workflowName: workflow.name,
          pagesProcessed: 0,
          imagesDownloaded: 0,
          filesDownloaded: 0,
          errors: [error instanceof Error ? error.message : String(error)]
        });
      }
    }

    // Generate missing links report
    await this.generateMissingLinksReport();

    return results;
  }

  private async buildGlobalLinkRegistry(): Promise<void> {
    console.log('Building global link registry...');

    for (const workflow of this.workflows) {
      try {
        const result = await this.notionClient.extractFromUrl(workflow.url);
        const workflowOutputPath = this.getWorkflowOutputPath(workflow.name);

        if ('blocks' in result) {
          // Single page
          const outputPath = path.join(workflowOutputPath, 'pages', `${this.sanitizeFilename(result.title || 'untitled')}.md`);
          this.linkRegistryBuilder.addPage(result, outputPath, undefined, workflow.name);
        } else if ('pages' in result) {
          // Database
          const dbOutputPath = path.join(workflowOutputPath, 'pages', `${this.sanitizeFilename(result.title || 'untitled-database')}.md`);
          this.linkRegistryBuilder.addDatabase(result, dbOutputPath, workflow.name);

          // Add individual database pages to registry
          for (const dbPage of result.pages) {
            // Extract title from properties if available
            const title = this.extractTitleFromProperties(dbPage.properties) || `page-${dbPage.id}`;
            const pageOutputPath = path.join(workflowOutputPath, 'pages', `${this.sanitizeFilename(title)}.md`);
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
        }
      } catch (error) {
        console.warn(`Warning: Could not add workflow '${workflow.name}' to registry:`, error);
      }
    }

    const stats = this.linkRegistryBuilder.getStats();
    console.log(`Global registry built: ${stats.pages} pages, ${stats.databases} databases`);
  }

  private async processWorkflow(workflow: WorkflowDefinition): Promise<WorkflowProcessingResult> {
    console.log(`Processing workflow: ${workflow.name}`);

    const result: WorkflowProcessingResult = {
      workflowName: workflow.name,
      pagesProcessed: 0,
      imagesDownloaded: 0,
      filesDownloaded: 0,
      errors: []
    };

    try {
      const workflowOutputPath = this.getWorkflowOutputPath(workflow.name);
      await this.ensureDirectoryExists(workflowOutputPath);
      await this.ensureDirectoryExists(path.join(workflowOutputPath, 'pages'));
      await this.ensureDirectoryExists(path.join(workflowOutputPath, 'images'));
      await this.ensureDirectoryExists(path.join(workflowOutputPath, 'files'));

      const notionResult = await this.notionClient.extractFromUrl(workflow.url);
      const workflowConfig = this.mergeConfigs(this.globalConfig, workflow.config);
      const linkRegistry = this.linkRegistryBuilder.buildRegistry();

      if ('blocks' in notionResult) {
        // Single page
        const processor = new PageProcessor();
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
      console.error(`Error in workflow '${workflow.name}':`, error);
    }

    return result;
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
      console.log(`Missing links report generated: ${reportPath}`);
      console.log(`Found ${this.missingLinks.size} missing links`);
    } catch (error) {
      console.error('Error generating missing links report:', error);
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

  private getWorkflowOutputPath(workflowName: string): string {
    return path.join(this.globalConfig.output.baseDir, this.sanitizeFilename(workflowName));
  }

  private mergeConfigs(globalConfig: GlobalConfig, workflowConfig?: Partial<Config>): Config {
    if (!workflowConfig) {
      return {
        output: globalConfig.output,
        frontmatter: globalConfig.frontmatter || { include: [], custom: {} },
        links: globalConfig.links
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
      links: globalConfig.links ? { ...globalConfig.links, ...workflowConfig.links } : workflowConfig.links
    };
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
}