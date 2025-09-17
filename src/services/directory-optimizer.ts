import { RecursiveConfig } from '../types/config';
import { DiscoveredChildPage } from './child-page-discovery';

export interface DirectoryAnalysis {
  shouldCreateDirectory: boolean;
  reason: string;
  fileCount: number;
  threshold: number;
}

export class DirectoryOptimizer {

  /**
   * Determines if a directory should be created based on the number of files
   * that would be placed in it and the configuration threshold.
   */
  shouldCreateDirectory(
    parentPath: string,
    siblingPages: DiscoveredChildPage[],
    config: RecursiveConfig
  ): DirectoryAnalysis {
    const threshold = config.minFilesForDirectory || 2;
    const fileCount = siblingPages.length;

    // Always create directory if threshold is 1 or less (backward compatibility)
    if (threshold <= 1) {
      return {
        shouldCreateDirectory: true,
        reason: 'Threshold set to 1 or less - always create directories',
        fileCount,
        threshold
      };
    }

    // Create directory only if we have enough files
    const shouldCreate = fileCount >= threshold;

    return {
      shouldCreateDirectory: shouldCreate,
      reason: shouldCreate
        ? `${fileCount} files >= threshold of ${threshold}`
        : `${fileCount} files < threshold of ${threshold} - will flatten to parent`,
      fileCount,
      threshold
    };
  }

  /**
   * Groups child pages by their immediate parent to enable sibling counting.
   * This is used to analyze how many files would be placed at each directory level.
   */
  groupChildPagesBySiblings(childPages: DiscoveredChildPage[]): Map<string, DiscoveredChildPage[]> {
    const siblingGroups = new Map<string, DiscoveredChildPage[]>();

    for (const childPage of childPages) {
      const parentKey = `${childPage.parentId}:${childPage.hierarchyLevel}`;

      if (!siblingGroups.has(parentKey)) {
        siblingGroups.set(parentKey, []);
      }

      siblingGroups.get(parentKey)!.push(childPage);
    }

    return siblingGroups;
  }

  /**
   * Analyzes the entire hierarchy to determine which directories should be created
   * vs which files should be flattened to parent levels.
   */
  analyzeHierarchy(
    allChildPages: DiscoveredChildPage[],
    config: RecursiveConfig
  ): Map<string, DirectoryAnalysis> {
    const siblingGroups = this.groupChildPagesBySiblings(allChildPages);
    const analysisResults = new Map<string, DirectoryAnalysis>();

    for (const [parentKey, siblings] of siblingGroups) {
      const firstSibling = siblings[0];
      const parentPath = firstSibling.parentPath || '';

      const analysis = this.shouldCreateDirectory(parentPath, siblings, config);
      analysisResults.set(parentKey, analysis);
    }

    return analysisResults;
  }

  /**
   * Determines if a specific child page should be placed in a new directory
   * or flattened to the parent level based on how many files will be in that directory.
   */
  shouldCreateDirectoryForChild(
    childPage: DiscoveredChildPage,
    allChildPages: DiscoveredChildPage[],
    config: RecursiveConfig
  ): boolean {
    const threshold = config.minFilesForDirectory || 2;

    // Always create directory if threshold is 1 or less (backward compatibility)
    if (threshold <= 1) {
      return true;
    }

    // Count how many files would be placed in this page's directory:
    // 1. The page itself (1 file)
    // 2. Any children of this page
    const childrenOfThisPage = allChildPages.filter(p => p.parentId === childPage.id);
    const totalFilesInDirectory = 1 + childrenOfThisPage.length;

    // Create directory only if we have enough files
    return totalFilesInDirectory >= threshold;
  }
}