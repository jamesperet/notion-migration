# Recursive Child Page Hierarchy Implementation Plan

## Overview
Implement configurable recursive child page processing that preserves or transforms Notion page hierarchies based on user preferences. This system will maintain link integrity while providing flexible output organization strategies.

## Configuration Schema

### New Types (`src/types/config.ts`)
```typescript
export interface RecursiveConfig {
  enabled: boolean;
  strategy: 'flat' | 'hierarchy' | 'hybrid';
  maxDepth?: number;                    // Max levels to process (default: 10)
  directoryDepth?: number;              // Max directory nesting for hybrid (default: 2)
  flattenSeparator?: string;            // Separator for flattened names (default: '--')
  pathTemplate?: string;                // Custom path template (default: '{parent-path}/{title}.md')
  preservePageOrder?: boolean;          // Maintain Notion page order (default: true)
  childPagePrefix?: string;             // Optional prefix for child pages
}

export interface GlobalConfig {
  output: OutputConfig;
  frontmatter?: FrontmatterConfig;
  links?: LinkConfig;
  linkOverrides?: Record<string, LinkOverride>;
  recursive?: RecursiveConfig;          // Add recursive config
}

export interface WorkflowDefinition {
  name: string;
  url: string;
  config?: Partial<Config>;
  recursive?: RecursiveConfig;          // Workflow-specific recursive config
}
```

### Template Variables Extension
```typescript
export interface TemplateVariables {
  title?: string;
  'page-id'?: string;
  'database-name'?: string;
  type?: string;
  filename?: string;
  ext?: string;
  index?: number;
  date?: string;
  'parent-path'?: string;               // New: Path to parent page
  'hierarchy-level'?: number;           // New: Depth level (0 = root)
  'page-order'?: number;                // New: Order within parent
}
```

## Step-by-Step Implementation

### 1. Update Configuration Types
**File:** `src/types/config.ts`
- Add `RecursiveConfig` interface
- Extend `GlobalConfig` and `WorkflowDefinition` with recursive options
- Update `TemplateVariables` with hierarchy-specific variables

### 2. Extend Default Configuration
**File:** `src/config/default-config.ts`
```typescript
export const DEFAULT_RECURSIVE_CONFIG: RecursiveConfig = {
  enabled: false,
  strategy: 'hierarchy',
  maxDepth: 10,
  directoryDepth: 2,
  flattenSeparator: '--',
  pathTemplate: '{parent-path}/{title}.md',
  preservePageOrder: true,
  childPagePrefix: undefined
};
```

### 3. CLI Commander Setup
**File:** `src/cli/commander-setup.ts`
- Add `--recursive` flag for enabling recursive processing
- Add `--hierarchy-strategy <strategy>` option
- Add `--max-depth <number>` option
- Add `--flatten-separator <separator>` option

### 4. Child Page Discovery Service
**File:** `src/services/child-page-discovery.ts` (NEW)
```typescript
export interface DiscoveredChildPage {
  id: string;
  title: string;
  url: string;
  parentId: string;
  hierarchyLevel: number;
  pageOrder: number;
  parentPath: string;
}

export class ChildPageDiscoveryService {
  constructor(private client: Client) {}

  async discoverChildPages(
    rootPageId: string,
    config: RecursiveConfig,
    parentPath: string = '',
    currentLevel: number = 0
  ): Promise<DiscoveredChildPage[]>

  private async extractChildPageIds(pageId: string): Promise<string[]>
  private async getPageTitle(pageId: string): Promise<string>
  private calculateChildPath(parentPath: string, childTitle: string, config: RecursiveConfig): string
}
```

### 5. Hierarchy Path Generator
**File:** `src/services/hierarchy-path-generator.ts` (NEW)
```typescript
export class HierarchyPathGenerator {
  constructor(private config: RecursiveConfig) {}

  generatePath(
    childPage: DiscoveredChildPage,
    baseOutputPath: string
  ): string

  private generateHierarchyPath(childPage: DiscoveredChildPage): string
  private generateFlatPath(childPage: DiscoveredChildPage): string
  private generateHybridPath(childPage: DiscoveredChildPage): string
}
```

### 6. Update NotionPageService
**File:** `src/services/notion-page.ts`
- Add method `discoverChildPages()` that uses `ChildPageDiscoveryService`
- Modify `shouldProcessChildBlocks()` to respect recursive config
- Add option to extract child page metadata without processing content

### 7. Enhanced Link Registry Builder
**File:** `src/services/link-registry.ts`
- Update `addPage()` to accept hierarchy information
- Add method `addChildPage()` for hierarchical page registration
- Store parent-child relationships for link resolution

### 8. Hierarchy-Aware Link Transformer
**File:** `src/services/link-transformer.ts`
- Update link transformation to handle relative paths in hierarchies
- Calculate correct relative paths between nested pages
- Support different link formats for different hierarchy levels

### 9. Update Workflow Engine
**File:** `src/services/workflow-engine.ts`
- Modify `buildGlobalLinkRegistry()` to discover child pages recursively
- Add child page processing to workflow execution
- Ensure proper directory creation for hierarchical structures

### 10. Update Page Processor
**File:** `src/processors/page-processor.ts`
- Add support for processing child pages with hierarchy context
- Update path generation to use `HierarchyPathGenerator`
- Ensure assets are organized according to hierarchy strategy

### 11. Update Command Handlers
**File:** `src/cli/command-handlers.ts`
- Modify single-page handler to support `--recursive` flag
- Pass recursive configuration to processing pipeline
- Update workflow handler to merge recursive configs

### 12. Template Engine Updates
**File:** `src/config/template-engine.ts`
- Add support for new template variables (`parent-path`, `hierarchy-level`, etc.)
- Update path processing to handle hierarchical structures
- Ensure template resolution works with nested directories

### 13. Configuration Loading
**File:** `src/config/config-loader.ts`
- Add recursive config validation
- Merge global and workflow-specific recursive configs
- Validate hierarchy strategy and depth settings

## Directory Structure Examples

### Strategy: 'hierarchy'
```
output/
├── project-management/
│   ├── project-management.md
│   ├── planning/
│   │   ├── planning.md
│   │   ├── requirements/
│   │   │   ├── requirements.md
│   │   │   ├── functional-requirements.md
│   │   │   └── non-functional-requirements.md
│   │   └── timeline.md
│   └── development/
│       ├── development.md
│       └── frontend/
│           ├── frontend.md
│           └── components.md
```

### Strategy: 'flat'
```
output/
├── project-management.md
├── project-management--planning.md
├── project-management--planning--requirements.md
├── project-management--planning--requirements--functional-requirements.md
├── project-management--planning--requirements--non-functional-requirements.md
├── project-management--planning--timeline.md
├── project-management--development.md
├── project-management--development--frontend.md
└── project-management--development--frontend--components.md
```

### Strategy: 'hybrid' (directoryDepth: 2)
```
output/
├── project-management.md
├── planning/
│   ├── planning.md
│   ├── planning--requirements.md
│   ├── planning--requirements--functional-requirements.md
│   ├── planning--requirements--non-functional-requirements.md
│   └── timeline.md
└── development/
    ├── development.md
    ├── development--frontend.md
    └── development--frontend--components.md
```

## Link Resolution Strategy

### Hierarchy Strategy Links
- Parent to child: `[Planning](./planning/planning.md)`
- Child to parent: `[Project](../project-management.md)`
- Sibling: `[Timeline](./timeline.md)`
- Cousin: `[Frontend](../../development/frontend/frontend.md)`

### Flat Strategy Links
- All links: `[Planning](./project-management--planning.md)`

### Hybrid Strategy Links
- Mixed relative paths based on actual file locations

## Asset Organization

### Images and Files
- **Hierarchy**: Follow page directory structure
- **Flat**: Use page-id based organization
- **Hybrid**: Combine both approaches based on depth

## Configuration Examples

### Minimal Recursive Config
```json
{
  "recursive": {
    "enabled": true
  }
}
```

### Advanced Hierarchy Config
```json
{
  "recursive": {
    "enabled": true,
    "strategy": "hierarchy",
    "maxDepth": 5,
    "preservePageOrder": true,
    "pathTemplate": "{parent-path}/{title}.md"
  }
}
```

### Flat Organization Config
```json
{
  "recursive": {
    "enabled": true,
    "strategy": "flat",
    "flattenSeparator": "__",
    "childPagePrefix": "child-"
  }
}
```

### Hybrid Config for Limited Depth
```json
{
  "recursive": {
    "enabled": true,
    "strategy": "hybrid",
    "directoryDepth": 2,
    "flattenSeparator": "--",
    "maxDepth": 10
  }
}
```

## Testing Strategy

### Unit Tests
- `tests/hierarchy-path-generator.test.ts`
- `tests/child-page-discovery.test.ts`
- `tests/recursive-link-transformation.test.ts`

### Integration Tests
- Test full recursive processing pipeline
- Verify link integrity across different strategies
- Test asset organization in hierarchical structures

### Test Data Structure
```
Root Page
├── Chapter 1
│   ├── Section 1.1
│   │   └── Subsection 1.1.1
│   └── Section 1.2
└── Chapter 2
    └── Section 2.1
```

## Implementation Priorities

1. **Phase 1**: Core hierarchy types and discovery service
2. **Phase 2**: Path generation and link transformation
3. **Phase 3**: Workflow and CLI integration
4. **Phase 4**: Advanced features (ordering, prefixes, templates)
5. **Phase 5**: Testing and documentation
6. **Phase 6**: Documentation updates

## Backward Compatibility

- Default `recursive.enabled = false` maintains current behavior
- Existing configurations work unchanged
- New features are opt-in only
- Link transformation respects existing strategies when not recursive

## Documentation Updates

### 14. Update README.md
**File:** `README.md`

#### New Sections to Add:
- **Recursive Child Page Processing** section in main features
- **Hierarchy Strategies** explanation with visual examples
- **CLI Recursive Options** in command reference
- **Configuration Examples** for each hierarchy strategy
- **Use Cases** section showing when to use each strategy

#### Content Updates:
```markdown
## Recursive Child Page Processing

Extract not just individual pages but entire page hierarchies with flexible organization strategies.

### Hierarchy Strategies

#### Preserve Hierarchy (`hierarchy`)
Maintains Notion's page structure as nested directories:
```
Root Page/
├── Chapter 1/
│   ├── Section 1.1.md
│   └── Section 1.2.md
└── Chapter 2/
    └── Section 2.1.md
```

#### Flat Structure (`flat`)
All pages in single directory with hierarchical naming:
```
├── root-page.md
├── root-page--chapter-1.md
├── root-page--chapter-1--section-1-1.md
└── root-page--chapter-2--section-2-1.md
```

#### Hybrid Approach (`hybrid`)
Limited directory depth with flattened deeper levels:
```
Root Page/
├── Chapter 1/
│   ├── chapter-1--section-1-1.md
│   └── chapter-1--section-1-2.md
└── Chapter 2/
    └── chapter-2--section-2-1.md
```

### CLI Usage
```bash
# Enable recursive processing with default hierarchy strategy
npm run dev https://notion.so/page-url --recursive

# Specify hierarchy strategy
npm run dev https://notion.so/page-url --recursive --hierarchy-strategy flat

# Limit processing depth
npm run dev https://notion.so/page-url --recursive --max-depth 3
```

### Configuration Examples
```json
{
  "recursive": {
    "enabled": true,
    "strategy": "hierarchy",
    "maxDepth": 5,
    "preservePageOrder": true
  }
}
```
```

#### Update Existing Sections:
- Add recursive options to **Configuration Reference**
- Update **Template Variables** section with new hierarchy variables
- Add recursive examples to **Workflow Configuration**

### 15. Update CLAUDE.md
**File:** `CLAUDE.md`

#### Core Services Section Update:
```markdown
### Core Services (`src/services/`)
- **notion-client.ts** - Main orchestrator, URL routing, auto-detects page vs database
- **notion-page.ts** - Page extraction with cross-page protection (prevents recursive content extraction)
- **notion-database.ts** - Database extraction with pagination support
- **child-page-discovery.ts** - Recursive child page discovery and hierarchy mapping (NEW)
- **hierarchy-path-generator.ts** - Flexible path generation for different hierarchy strategies (NEW)
- **markdown-converter.ts** - Markdown conversion with local asset paths and link transformation
- **workflow-engine.ts** - Multi-workspace processing with global link resolution
- **link-transformer.ts** - Configurable link format conversion with hierarchy awareness
- **image-downloader.ts** + **file-downloader.ts** - Asset downloading and organization
```

#### Key Features Section Update:
```markdown
### ✅ What's Working
- **Enhanced Workflow System** - Multi-workspace processing with global link resolution
- **Recursive Hierarchy Processing** - Extract child pages with flexible organization strategies (NEW)
- **Modern CLI** - Professional interface with 90% reduction in console spam
- **Cross-page Protection** - Prevents accidental extraction of linked page content (configurable)
- **Hierarchy Preservation** - Maintain, flatten, or hybrid organization of page structures (NEW)
- **Smart Link Resolution** - Relative paths that work with chosen hierarchy strategy (NEW)
- **Link Transformation** - Converts internal Notion links to Obsidian/relative/custom formats
- **Complete Asset Handling** - Images and files downloaded with local path rewriting
- **Two-pass Processing** - Builds link registry first, then converts with full context
- **Configuration System** - JSON-based config with template variables and hierarchy settings
```

#### Important Patterns Section Update:
```markdown
### Important Patterns
- **Service-oriented design** - Clean separation between extraction, conversion, and asset handling
- **Hierarchy-aware processing** - Configurable child page discovery and organization strategies (NEW)
- **Cross-page protection** - `shouldProcessChildBlocks()` in notion-page.ts prevents recursive fetching (configurable)
- **Two-pass link resolution** - Registry building → content generation for accurate cross-workflow links
- **Flexible path generation** - Template variables with hierarchy context for custom organization (NEW)
- **Template variables** - `{title}`, `{page-id}`, `{parent-path}`, `{hierarchy-level}` for flexible path patterns
```

#### Key Commands Section Update:
```markdown
**Key Commands**:
- `npm run dev <url>` - Extract single page/database
- `npm run dev <url> --recursive` - Extract page with all child pages (NEW)
- `npm run dev <url> --recursive --hierarchy-strategy flat` - Recursive with flat organization (NEW)
- `npm run dev --config workflow.json` - Multi-workflow processing
- `npm run build` - Compile TypeScript
- `npm run lint` / `npm run typecheck` - Code quality checks (run after changes)
```

#### Add New Section:
```markdown
## Recursive Processing

### Hierarchy Strategies
The system supports three main strategies for organizing recursive child page extractions:

1. **`hierarchy`** - Preserves Notion's page structure as nested directories
2. **`flat`** - Places all pages in single directory with hierarchical naming
3. **`hybrid`** - Limited directory depth with flattened deeper levels

### Configuration
Recursive processing is configured via the `recursive` section in configuration files or CLI flags for single-page extraction.

### Link Resolution
The link transformation system automatically calculates correct relative paths based on the chosen hierarchy strategy, ensuring links work correctly regardless of organization method.
```

## Future Enhancements

- Visual hierarchy maps in output
- Custom hierarchy transformation rules
- Integration with external tools (Obsidian Graph, etc.)
- Parallel processing of hierarchy branches
- Incremental hierarchy updates