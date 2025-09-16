# Claude Development Notes

## Quick Reference

**User Documentation**: See [README.md](./README.md) for setup, usage examples, and configuration details.

**Testing**: `npm test` (uses Vitest) | `npm run test:watch` for watch mode

**Key Commands**:
- `npm run dev <url>` - Extract single page/database
- `npm run dev --config workflow.json` - Multi-workflow processing
- `npm run build` - Compile TypeScript
- `npm run lint` / `npm run typecheck` - Code quality checks (run after changes)

## Project Architecture

### Core Services (`src/services/`)
- **notion-client.ts** - Main orchestrator, URL routing, auto-detects page vs database
- **notion-page.ts** - Page extraction with cross-page protection (prevents recursive content extraction)
- **notion-database.ts** - Database extraction with pagination support
- **markdown-converter.ts** - Markdown conversion with local asset paths and link transformation
- **workflow-engine.ts** - Multi-workspace processing with global link resolution (NEW)
- **link-transformer.ts** - Configurable link format conversion (Obsidian, relative, custom)
- **image-downloader.ts** + **file-downloader.ts** - Asset downloading and organization

### CLI System (`src/cli/`) - Modernized Sept 2025
- **commander-setup.ts** - Professional CLI framework (Commander.js)
- **logger.ts** - Elegant output with spinners, colors, 90% spam reduction
- **progress-manager.ts** - Real-time progress tracking
- **command-handlers.ts** - Clean business logic separation

### Processors (`src/processors/`)
- **page-processor.ts** - Single page processing orchestration
- **database-processor.ts** - Batch database processing with progress tracking
- **converter-factory.ts** - Centralized converter configuration

### Configuration (`src/config/`)
- **config-loader.ts** - JSON config loading with validation
- **template-engine.ts** - Path template processing (`{title}`, `{page-id}`, etc.)
- **default-config.ts** - Backward-compatible defaults

## Key Features & Current State

### ✅ What's Working
- **Enhanced Workflow System** - Multi-workspace processing with global link resolution
- **Modern CLI** - Professional interface with 90% reduction in console spam (Sept 2025)
- **Cross-page Protection** - Prevents accidental extraction of linked page content
- **Link Transformation** - Converts internal Notion links to Obsidian/relative/custom formats
- **Complete Asset Handling** - Images and files downloaded with local path rewriting
- **Two-pass Processing** - Builds link registry first, then converts with full context
- **Configuration System** - JSON-based config with template variables and link settings

### 🚧 Not Yet Implemented
- Obsidian vault integration
- Image optimization/format conversion
- Advanced database filtering

## Development Notes

### Important Patterns
- **Service-oriented design** - Clean separation between extraction, conversion, and asset handling
- **Cross-page protection** - `shouldProcessChildBlocks()` in notion-page.ts prevents recursive fetching
- **Two-pass link resolution** - Registry building → content generation for accurate cross-workflow links
- **Template variables** - `{title}`, `{page-id}`, `{database-name}` for flexible path patterns

### Key Dependencies Available
- `@notionhq/client` - Official Notion SDK
- `axios` - HTTP client for downloads
- `chalk`, `figures`, `ora` - Modern CLI styling and spinners
- `commander` - Professional CLI framework
- `js-yaml` - YAML front matter generation
- `vitest` - Testing framework

### Testing
- Tests in `tests/` directory
- Currently covers CLI argument parsing
- Run with `npm test` or `npm run test:watch`

### Environment
- Requires `NOTION_TOKEN` in `.env`
- TypeScript with strict type checking
- Cross-platform support (Windows/Mac/Linux)

## Recent Major Changes

### CLI Modernization (Sept 2025)
- Migrated to Commander.js from custom argument parsing
- 90% reduction in console output spam
- Real-time progress indicators with spinners
- Professional error handling and user guidance
- 80% reduction in main entry point size (128 → 26 lines)

### Cross-Page Content Prevention
- Added protection against recursive page extraction
- Child page blocks converted to proper links instead of embedded content
- Column layout support without cross-page fetching

### Enhanced Workflow System
- Multi-workspace processing with unified link resolution
- Global link registry across all workflows
- Missing link detection and override system
- Workflow-specific output organization

## Important Reminders

### NEVER create files unless absolutely necessary for achieving your goal
### ALWAYS prefer editing an existing file to creating a new one
### NEVER proactively create documentation files unless explicitly requested
### Always run lint/typecheck after making changes
### NEVER commit changes unless explicitly asked by the user

## File Structure Reference

```
src/
├── types/          # TypeScript interfaces (notion.ts, config.ts, links.ts, markdown.ts)
├── services/       # Core business logic (extraction, conversion, workflows)
├── processors/     # Processing orchestration (page, database, converter setup)
├── cli/           # Modern CLI system (logger, progress, commands)
├── config/        # Configuration loading and template processing
├── utils/         # Utilities (metadata, markdown blocks, file operations)
└── index.ts       # CLI entry point (26 lines)
```

For detailed usage examples, configuration options, and setup instructions, see [README.md](./README.md).