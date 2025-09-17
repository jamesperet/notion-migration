import path from 'path';
import { TemplateVariables } from '../types/config';
import { sanitizeFilename } from '../utils/file-utils';

export class TemplateEngine {
  private variables: TemplateVariables;

  constructor(variables: TemplateVariables = {}) {
    this.variables = variables;
  }

  /**
   * Update template variables
   */
  updateVariables(variables: TemplateVariables): void {
    this.variables = { ...this.variables, ...variables };
  }

  /**
   * Process a template string using instance variables
   */
  processTemplate(template: string, additionalVariables: TemplateVariables = {}): string {
    const allVariables = { ...this.variables, ...additionalVariables };
    return TemplateEngine.processTemplate(template, allVariables);
  }

  /**
   * Process hierarchy-aware path template
   */
  processHierarchyPath(template: string, additionalVariables: TemplateVariables = {}): string {
    const allVariables = { ...this.variables, ...additionalVariables };

    // Special handling for hierarchy paths
    let result = template;

    // Handle parent-path variable with special directory resolution
    if (allVariables['parent-path'] && result.includes('{parent-path}')) {
      const parentPath = String(allVariables['parent-path']);
      result = result.replace(/\{parent-path\}/g, parentPath);
    }

    // Process other variables normally
    Object.entries(allVariables).forEach(([key, value]) => {
      if (key !== 'parent-path' && value !== undefined && value !== null) {
        const placeholder = `{${key}}`;
        result = result.replace(new RegExp(placeholder, 'g'), String(value));
      }
    });

    return this.normalizePath(result);
  }

  /**
   * Normalize path for cross-platform compatibility
   */
  private normalizePath(pathStr: string): string {
    return pathStr
      .replace(/\\/g, '/')
      .replace(/\/+/g, '/')
      .replace(/^\//, '');
  }
  /**
   * Process a template string by replacing variables with actual values
   */
  static processTemplate(template: string, variables: TemplateVariables): string {
    let result = template;

    // Replace all template variables
    Object.entries(variables).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        const placeholder = `{${key}}`;
        result = result.replace(new RegExp(placeholder, 'g'), String(value));
      }
    });

    return result;
  }

  /**
   * Process a path template and return a sanitized, cross-platform path
   */
  static processPath(pathTemplate: string, variables: TemplateVariables): string {
    const processedPath = this.processTemplate(pathTemplate, variables);

    // Split path into segments, sanitize each segment, then rejoin
    const segments = processedPath.split(/[/\\]/).map(segment =>
      segment ? sanitizeFilename(segment) : segment
    );

    // Use forward slashes for cross-platform compatibility
    return segments.join('/');
  }

  /**
   * Process a filename template and return a sanitized filename
   */
  static processFilename(filenameTemplate: string, variables: TemplateVariables): string {
    const processedFilename = this.processTemplate(filenameTemplate, variables);
    return sanitizeFilename(processedFilename);
  }

  /**
   * Get the full path by combining directory and filename
   */
  static getFullPath(
    baseDir: string,
    directoryTemplate: string,
    filenameTemplate: string,
    variables: TemplateVariables
  ): string {
    const processedBaseDir = this.processPath(baseDir, variables);
    const processedDirectory = this.processPath(directoryTemplate, variables);
    const processedFilename = this.processFilename(filenameTemplate, variables);

    // Combine all parts
    const fullPath = path.posix.join(processedBaseDir, processedDirectory, processedFilename);

    // Ensure we use forward slashes for consistency
    return fullPath.replace(/\\/g, '/');
  }

  /**
   * Get the relative path from the base directory
   */
  static getRelativePath(
    directoryTemplate: string,
    filenameTemplate: string,
    variables: TemplateVariables
  ): string {
    const processedDirectory = this.processPath(directoryTemplate, variables);
    const processedFilename = this.processFilename(filenameTemplate, variables);

    // Combine directory and filename
    const relativePath = path.posix.join(processedDirectory, processedFilename);

    // Ensure we use forward slashes for consistency
    return relativePath.replace(/\\/g, '/');
  }

  /**
   * Validate that a template string contains only valid variables
   */
  static validateTemplate(template: string, validVariables: string[]): boolean {
    const variablePattern = /\{([^}]+)\}/g;
    const matches = template.match(variablePattern);

    if (!matches) return true; // No variables to validate

    for (const match of matches) {
      const variable = match.slice(1, -1); // Remove { and }
      if (!validVariables.includes(variable)) {
        return false;
      }
    }

    return true;
  }

  /**
   * Get all variables used in a template
   */
  static extractVariables(template: string): string[] {
    const variablePattern = /\{([^}]+)\}/g;
    const variables: string[] = [];
    let match;

    while ((match = variablePattern.exec(template)) !== null) {
      const variable = match[1];
      if (!variables.includes(variable)) {
        variables.push(variable);
      }
    }

    return variables;
  }
}