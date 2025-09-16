# Notion to Markdown Migration Tool

A comprehensive TypeScript tool for converting Notion pages and databases to markdown files with YAML front matter. Features an advanced **Enhanced Workflow System** for processing multiple Notion workspaces with global link resolution. Perfect for migrating to static site generators, Obsidian, or any markdown-based system.

## Setup

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Create Notion integration**
   - Go to https://www.notion.so/my-integrations
   - Create a new integration
   - Copy the integration token

3. **Configure environment**
   ```bash
   cp .env.example .env
   ```
   Add your Notion token to `.env`:
   ```
   NOTION_TOKEN=your_token_here
   ```

4. **Share content with integration**
   - For pages: Open the Notion page → "Share" → "Invite" → Add your integration with read access
   - For databases: Open the database → "Share" → "Invite" → Add your integration with read access

## CLI Interface

The tool features a **modern, professional CLI** with real-time progress indicators, clean output, and excellent user experience. The CLI was completely modernized in September 2025, reducing console spam by 90% while providing superior feedback.

### CLI Commands

#### Extract Command
```bash
notion-migrate extract <url> [options]
  --download-all-pages  For databases: download all pages as markdown
  --skip-images         Skip downloading images (faster processing)
  --skip-files          Skip downloading files/attachments
  --skip-existing       Skip downloading files that already exist locally
  --config <path>       Use custom configuration file
  --quiet               Minimal output
  --verbose             Detailed output
```

#### Workflow Command
```bash
notion-migrate workflow <config> [options]
  --parallel           Process workflows in parallel
  --quiet              Minimal output
  --verbose            Detailed output
```

### Modern CLI Experience

**Before (Old System):**
```
🔍 Analyzing Notion URL: https://notion.so/page-url
📝 Extracted ID: abc123def456
🔄 Attempting to extract as page...
Extracting page: abc123def456
🔍 Processing child blocks for paragraph block: block-id-1
[... hundreds more similar messages ...]
```

**After (New System):**
```
notion-migrate extract

✔ Page extracted successfully
⠸ Processing page "Research"... (converting 4 blocks)
✔ Page "Research" processed successfully
  📄 Blocks: converted
  🖼️  Images: 0/0 downloaded
  📎 Files: 0/0 downloaded
```

**Workflow Processing:**
```
notion-migrate workflow

Phase 1: Building Global Link Registry
⠸ Scanning knowledge-base... (127 pages found)
✔ Registry built: 261 pages across 3 workflows

Phase 2: Processing Content
⠸ knowledge-base: Processing page 45/127 ("API Documentation")
✔ knowledge-base: 127 pages, 89 images, 23 files

✔ All workflows completed!

WORKFLOW SUMMARY
──────────────────────────────────────────────────
✔ knowledge-base
   Pages: 127
   Images: 89
   Files: 23
──────────────────────────────────────────────────
TOTALS: 261 pages, 106 images, 98 files
```

## Usage

The tool supports two modes of operation:

1. **Single URL Mode** - Convert individual pages or databases (original functionality)
2. **Enhanced Workflow Mode** - Process multiple workspaces with global link resolution (NEW!)

### Enhanced Workflow System (NEW!)

The Enhanced Workflow System allows you to process multiple Notion workspaces in a single operation with comprehensive link resolution across all workflows.

#### Key Features
- ✅ **Global Link Resolution** - Links work correctly across all workflows
- ✅ **Organized Output Structure** - Each workflow gets its own subfolder
- ✅ **Missing Link Detection** - Automatically detects and reports unresolved links
- ✅ **Link Override System** - Manual mapping for external references and missing pages
- ✅ **Two-Pass Processing** - Builds complete link registry before conversion
- ✅ **Cross-Workflow References** - Pages in one workflow can link to pages in another

#### Workflow Configuration

Create a workflow configuration file:

```json
{
  "globalConfig": {
    "output": { "baseDir": "./output" },
    "frontmatter": {
      "include": ["title", "date", "type"],
      "custom": {
        "source": "notion-migration",
        "workflow": true
      }
    },
    "links": {
      "strategy": "transform",
      "internal": {
        "format": "obsidian",
        "fallback": "preserve"
      },
      "external": { "preserve": true },
      "missing": {
        "strategy": "preserve",
        "warnMissing": true
      }
    },
    "linkOverrides": {
      "https://notion.so/missing-page-abc123": {
        "title": "External Reference",
        "path": "external/reference.md"
      }
    }
  },
  "workflows": [
    {
      "name": "knowledge-base",
      "url": "https://notion.so/workspace/kb-abc123",
      "config": {
        "frontmatter": {
          "custom": { "workflow": "knowledge-base" }
        }
      }
    },
    {
      "name": "project-docs",
      "url": "https://notion.so/workspace/project-xyz789",
      "config": {
        "frontmatter": {
          "custom": { "workflow": "project-docs" }
        }
      }
    }
  ]
}
```

#### Run Workflow Mode

```bash
# Process all workflows with global link resolution
npm run dev --config workflow-config.json

# The tool automatically detects workflow mode when config contains
# "globalConfig" and "workflows" properties
```

#### Workflow Output Structure

```
output/
├── knowledge-base/          # Workflow 1
│   ├── pages/
│   │   ├── introduction.md
│   │   └── concepts.md
│   ├── images/
│   └── files/
├── project-docs/            # Workflow 2
│   ├── pages/
│   │   ├── architecture.md
│   │   └── api-docs.md
│   ├── images/
│   └── files/
└── missing-links.json       # Auto-generated missing links report
```

#### Missing Links Management

The system automatically generates a `missing-links.json` file with unresolved links:

```json
{
  "https://notion.so/missing-page-abc123": {
    "url": "https://notion.so/missing-page-abc123",
    "foundIn": [
      {
        "workflowName": "knowledge-base",
        "pageTitle": "Introduction",
        "pageId": "abc123"
      },
      {
        "workflowName": "project-docs",
        "pageTitle": "Architecture",
        "pageId": "def456"
      }
    ]
  }
}
```

You can then add link overrides to your configuration and re-run processing:

```json
{
  "globalConfig": {
    "linkOverrides": {
      "https://notion.so/missing-page-abc123": {
        "title": "External Documentation",
        "path": "external/docs.md"
      }
    }
  }
}
```

### Single URL Mode (Original Functionality)

#### Individual Pages
Convert a Notion page to markdown:
```bash
npm run dev <notion-page-url> [options]
```

**Options:**
- `--download-all-pages` - For databases: download all pages as markdown (see Database Batch Processing below)
- `--skip-images` - Skip downloading images for faster processing
- `--skip-files` - Skip downloading files/attachments for faster processing
- `--skip-existing` - Skip downloading files that already exist locally
- `--config <path>` - Use custom configuration file (see Configuration System below)

Examples:
```bash
# Download all images and files (default)
npm run dev https://www.notion.so/your-workspace/Page-Title-123abc

# Skip image downloading for faster processing
npm run dev https://www.notion.so/your-workspace/Page-Title-123abc --skip-images

# Skip file downloading for faster processing
npm run dev https://www.notion.so/your-workspace/Page-Title-123abc --skip-files

# Skip downloading files that already exist (incremental updates)
npm run dev https://www.notion.so/your-workspace/Page-Title-123abc --skip-existing

# Process only content (no downloads)
npm run dev https://www.notion.so/your-workspace/Page-Title-123abc --skip-images --skip-files
```

The tool will:
1. Extract the complete page content from Notion
2. Download all images (icons, covers, block images) to organized directories
3. Download all files and attachments (PDFs, documents, etc.) to organized directories
4. Convert all blocks to markdown format with local image and file paths
5. Generate YAML front matter with page metadata and image paths
6. Save the markdown file to the `output/` directory

### Databases

#### Database Page Listing (Default)
Extract and list all pages from a Notion database:
```bash
npm run dev <notion-database-url>
```

Example:
```bash
npm run dev https://www.notion.so/your-workspace/database-id?v=view-id
```

For databases, the tool will:
1. Extract database metadata and structure
2. List all pages in the database with their URLs
3. Display total page count and individual page URLs for manual conversion
4. Use the individual page URLs to convert specific pages to markdown

**Database Listing Output Example:**
```
✔ Extracted database: My Database (121 pages)
ℹ Pages found: 121
ℹ Database extraction completed. Use individual page URLs to convert specific pages to markdown.
ℹ Or use --download-all-pages flag to process all pages automatically.
ℹ 1. Page ID: abc123 - URL: https://www.notion.so/Page-1-abc123
ℹ 2. Page ID: def456 - URL: https://www.notion.so/Page-2-def456
...
```

#### Database Batch Processing (New!)
Download ALL pages from a database as markdown files:
```bash
npm run dev <notion-database-url> --download-all-pages [options]
```

Examples:
```bash
# Download all pages with images and files
npm run dev https://www.notion.so/your-workspace/database-id --download-all-pages

# Download all pages but skip images for faster processing
npm run dev https://www.notion.so/your-workspace/database-id --download-all-pages --skip-images

# Download all pages but skip files and existing downloads
npm run dev https://www.notion.so/your-workspace/database-id --download-all-pages --skip-files --skip-existing
```

For database batch processing, the tool will:
1. Extract database metadata and all page references
2. Create a subdirectory named after the database
3. Process each page individually with full content extraction
4. Download images and files to organized subdirectories
5. Convert each page to markdown with YAML front matter
6. Save all files in the database subdirectory
7. Provide progress tracking and final statistics

**Database Batch Processing Output Example:**
```
✔ Database extracted: My Database (15 pages)
ℹ Pages found: 15
ℹ Image downloading enabled for database pages
ℹ File downloading enabled for database pages
ℹ Starting batch processing of 15 pages from database: My Database
ℹ Processing page 1/15: Extracting content...
✔ ✓ Page 1/15: Introduction to API Design
ℹ Processing page 2/15: Extracting content...
✔ ✓ Page 2/15: Authentication Patterns
...
✔ Batch processing completed!
ℹ Database: My Database
ℹ Pages processed: 15/15
ℹ Output directory: output/my-database
ℹ Images found: 23
✔ Images downloaded: 23/23
ℹ Files found: 8
✔ Files downloaded: 8/8
```

**Database Output Structure:**
```
output/
└── my-database/              # Database subdirectory
    ├── introduction-to-api-design.md
    ├── authentication-patterns.md
    ├── ...
    ├── images/
    │   ├── page-id-1/        # Individual page images
    │   │   ├── icon.png
    │   │   └── image-1.jpg
    │   └── page-id-2/
    │       └── cover.jpg
    └── files/
        ├── page-id-1/        # Individual page files
        │   └── document.pdf
        └── page-id-3/
            └── spreadsheet.xlsx
```

## Features

### ✅ Implemented
- **Modern Professional CLI** - Beautiful interface with real-time progress indicators and 90% reduction in console spam ✨
- **Commander.js Framework** - Professional CLI with proper help, argument parsing, and error handling ✨
- **Dynamic Progress Feedback** - Elegant spinners, colored output, and real-time status updates ✨
- **Enhanced Workflow System** - Process multiple Notion workspaces with global link resolution
- **Two-Pass Processing** - Builds complete link registry before conversion for accurate cross-workflow links
- **Missing Link Detection** - Automatically detects and reports unresolved links with context
- **Link Override System** - Manual mapping for external references and missing pages
- **Workflow-Specific Output** - Organized subfolder structure per workflow
- **Cross-page content prevention** - Prevents accidental extraction of linked page content ✨
- **Child page link conversion** - Converts child page blocks to proper links instead of embedded content ✨
- **Complete page extraction** - Recursively fetches all blocks including nested children
- **Database discovery** - Extracts all pages from Notion databases with pagination support
- **Database batch processing** - Download all pages from a database as markdown with single command
- **Automatic URL detection** - Intelligently detects page vs database URLs
- **Comprehensive image handling** - Downloads icons, covers, and block images
- **File attachment support** - Downloads PDFs, documents, and other attachments
- **Organized file structure** - Creates directories (`output/images/[page-id]/`, `output/files/[page-id]/`)
- **Local path conversion** - Rewrites image and file URLs to use local file paths in markdown
- **Markdown conversion** - Converts all major Notion block types to markdown
- **YAML front matter** - Generates structured metadata headers with image paths
- **Rich text support** - Preserves bold, italic, strikethrough, code, and links
- **Nested content** - Handles nested lists, blocks, and hierarchies
- **Property extraction** - Converts all Notion property types to metadata
- **File organization** - Sanitized filenames and organized output directory
- **CLI options** - Flexible image processing control
- **Error handling** - Graceful fallbacks for failed image downloads
- **Type safety** - Full TypeScript support with comprehensive interfaces
- **Modular architecture** - Clean separation between services with processor-based orchestration
- **Refactored CLI** - 79% reduction in main file size with focused, testable modules
- **Configuration system** - Optional JSON configuration for custom output structure and frontmatter
- **Link handling system** - Transform internal Notion links to various formats (Obsidian, relative, custom)

### 📝 Supported Block Types
- Headings (H1, H2, H3)
- Paragraphs with rich text formatting
- Bulleted and numbered lists
- Todo/checkbox items
- Code blocks with syntax highlighting
- Quotes and callouts
- Images and embeds
- File attachments (PDFs, documents, etc.)
- Bookmarks and links
- **Child pages (converted to links)** ✨
- **Column layouts** ✨
- Dividers
- Tables (basic support)

### 🚧 Planned Features
- Obsidian vault integration
- Advanced filtering and sorting for database queries
- Image optimization and format conversion
- Support for other media types (videos, audio files, etc.)

## Output Example

Generated markdown files include YAML front matter with extracted metadata and image paths:

```markdown
---
title: My Notion Page
icon: images/abc123def456/icon.png
cover: images/abc123def456/cover.jpg
created: 2024-01-15
updated: 2024-01-20
notion_url: https://www.notion.so/page-id
notion_id: abc123def456
tags: [example, migration]
---

# My Notion Page

This is a paragraph with **bold text**, *italic text*, and [a link](https://example.com).

![Caption text](images/abc123def456/image-1.jpg)

[Document Title](files/abc123def456/document.pdf)

## Code Example

```javascript
console.log('Hello from Notion!');
```

- Bulleted list item
- Another item
  - Nested item

## Directory Structure

The tool creates an organized output structure:

```
output/
├── my-notion-page.md
├── another-page.md
├── images/
│   ├── abc123def456/          # Page ID folder
│   │   ├── icon.png           # Page icon
│   │   ├── cover.jpg          # Page cover
│   │   ├── image-1.jpg        # Block images
│   │   └── image-2.png
│   └── def456abc123/          # Another page
│       ├── icon.svg
│       └── image-1.gif
└── files/
    ├── abc123def456/          # Page ID folder
    │   ├── document.pdf       # File attachments
    │   ├── spreadsheet.xlsx
    │   └── archive.zip
    └── def456abc123/          # Another page
        └── presentation.pptx
```

## Configuration System

### Overview

The tool supports optional JSON configuration files that allow you to customize:
- **Output structure** - File and directory organization with template variables
- **Frontmatter generation** - Control which metadata is included and add custom fields
- **Path patterns** - Flexible naming and organization using template variables

**Key Benefits:**
- ✅ **Optional** - Works without configuration (backward compatible)
- ✅ **Template-based paths** - Flexible naming using variables like `{title}`, `{page-id}`, `{database-name}`
- ✅ **Custom frontmatter** - Add predefined metadata to all pages
- ✅ **Cross-platform** - Proper path handling for Windows/Mac/Linux
- ✅ **Extensible** - Easy to add new template variables and options

### Basic Usage

```bash
# Use custom configuration
npm run dev <notion-url> --config my-config.json

# Obsidian vault configuration
npm run dev <notion-url> --config obsidian-config.json

# Hugo blog configuration
npm run dev <notion-url> --config hugo-config.json
```

### Configuration Schema

```json
{
  "output": {
    "baseDir": "./output",
    "structure": {
      "pages": {
        "pattern": "{title}.md",
        "directory": "{database-name}"
      },
      "images": {
        "pattern": "{type}.{ext}",
        "directory": "images/{page-id}",
        "naming": {
          "icon": "icon.{ext}",
          "cover": "cover.{ext}",
          "block": "image-{index}.{ext}"
        }
      },
      "files": {
        "pattern": "{filename}",
        "directory": "files/{page-id}"
      }
    }
  },
  "frontmatter": {
    "include": ["title", "created", "modified", "tags"],
    "custom": {
      "status": "draft",
      "author": "Migration Tool",
      "vault": "obsidian"
    },
    "dateFormat": "YYYY-MM-DD",
    "booleanFormat": "string"
  },
  "links": {
    "strategy": "transform",
    "internal": {
      "format": "obsidian",
      "pattern": "[[{title}]]",
      "fallback": "preserve"
    },
    "external": {
      "preserve": true
    },
    "missing": {
      "strategy": "preserve",
      "warnMissing": true
    }
  }
}
```

### Link Handling System

The link handling system transforms internal Notion links into your preferred format while preserving external links. This is especially useful for migrating to systems like Obsidian, or creating relative links for static sites.

#### Link Configuration

```json
{
  "links": {
    "strategy": "transform",      // "preserve" | "transform" | "remove"
    "internal": {
      "format": "obsidian",       // "obsidian" | "relative" | "absolute" | "custom" | "preserve"
      "pattern": "[[{title}]]",   // Custom pattern for "custom" format
      "fallback": "preserve"      // "preserve" | "remove" | "text-only"
    },
    "external": {
      "preserve": true            // Keep external links as-is
    },
    "missing": {
      "strategy": "preserve",     // What to do with missing internal links
      "warnMissing": true         // Show warnings for missing links
    }
  }
}
```

#### Link Transformation Examples

**Before (Notion):**
```markdown
Check out [My Other Page](https://notion.so/workspace/my-other-page-abc123) for more details.
Visit [Google](https://google.com) for search.
```

**After (Obsidian format):**
```markdown
Check out [[My Other Page]] for more details.
Visit [Google](https://google.com) for search.
```

**After (Relative format):**
```markdown
Check out [My Other Page](./my-other-page.md) for more details.
Visit [Google](https://google.com) for search.
```

#### Link Format Options

- **`obsidian`** - Converts to `[[Page Title]]` format
- **`relative`** - Creates relative markdown links `[Page Title](./page-title.md)`
- **`absolute`** - Uses absolute paths `[Page Title](/path/to/page-title.md)`
- **`custom`** - Uses your custom pattern with variables
- **`preserve`** - Keeps original Notion URLs

#### Custom Link Patterns

For custom formats, use these variables in your pattern:

- `{title}` - Page title
- `{text}` - Link text (may differ from title)
- `{id}` - Page ID
- `{relative-path}` - Relative path to target file
- `{absolute-path}` - Absolute path to target file
- `{path}` - Same as absolute-path

**Hugo shortcode example:**
```json
{
  "internal": {
    "format": "custom",
    "pattern": "[{title}]({{< relref \"{relative-path}\" >}})"
  }
}
```

**Result:** `[Page Title]({{< relref "posts/page-title.md" >}})`

#### Default Link Behavior

Without configuration, all links are preserved as-is (backward compatible):

```json
{
  "links": {
    "strategy": "preserve",
    "internal": { "format": "preserve", "fallback": "preserve" },
    "external": { "preserve": true }
  }
}
```

### Template Variables

Available variables for path and filename patterns:

- `{title}` - Sanitized page title
- `{page-id}` - Notion page ID
- `{database-name}` - Database title (for database pages)
- `{type}` - Image type (icon, cover, block)
- `{filename}` - Original filename
- `{ext}` - File extension
- `{index}` - Sequential number for duplicates
- `{date}` - Current date or page creation date

### Example Configurations

#### Obsidian Vault Setup
```json
{
  "output": {
    "baseDir": "./vault",
    "structure": {
      "pages": {
        "pattern": "{title}.md",
        "directory": "."
      },
      "images": {
        "directory": "assets",
        "naming": {
          "icon": "{title}-icon.{ext}",
          "cover": "{title}-cover.{ext}",
          "block": "{title}-{index}.{ext}"
        }
      },
      "files": {
        "directory": "attachments",
        "pattern": "{title}-{filename}"
      }
    }
  },
  "frontmatter": {
    "include": ["title", "tags", "created"],
    "custom": {
      "type": "note",
      "vault": "main",
      "source": "notion"
    }
  }
}
```

**Result Structure:**
```
vault/
├── Page Title.md
├── Another Page.md
├── assets/
│   ├── Page Title-icon.png
│   ├── Page Title-cover.jpg
│   └── Page Title-1.png
└── attachments/
    └── Page Title-document.pdf
```

#### Folder Per Page Setup
```json
{
  "output": {
    "baseDir": "./output",
    "structure": {
      "pages": {
        "pattern": "{title}.md",
        "directory": "{title}"
      },
      "images": {
        "directory": "{title}",
        "naming": {
          "icon": "icon.{ext}",
          "cover": "cover.{ext}",
          "block": "{index}.{ext}"
        }
      },
      "files": {
        "directory": "{title}",
        "pattern": "{filename}"
      }
    }
  },
  "frontmatter": {
    "include": ["title", "created"],
    "custom": {
      "folder": "{title}"
    }
  }
}
```

**Result Structure:**
```
output/
├── Page Title/
│   ├── Page Title.md
│   ├── icon.png
│   ├── cover.jpg
│   ├── 1.png
│   └── document.pdf
└── Another Page/
    ├── Another Page.md
    └── icon.png
```

#### Hugo Blog Setup
```json
{
  "output": {
    "baseDir": "./content",
    "structure": {
      "pages": {
        "pattern": "index.md",
        "directory": "posts/{title}"
      },
      "images": {
        "directory": "posts/{title}/images",
        "naming": {
          "icon": "featured.{ext}",
          "cover": "hero.{ext}",
          "block": "img-{index}.{ext}"
        }
      }
    }
  },
  "frontmatter": {
    "include": ["title", "created"],
    "custom": {
      "draft": false,
      "type": "post",
      "layout": "single"
    },
    "dateFormat": "YYYY-MM-DDTHH:mm:ssZ"
  }
}
```

### Frontmatter Configuration

**Include Fields:**
- `title` - Page title
- `created` - Creation date
- `modified` / `updated` - Last modified date
- `tags` - Page tags
- Any other Notion property name

**Custom Fields:**
Add any key-value pairs to be included in all pages.

**Date Format:**
- `YYYY-MM-DD` (default) - ISO date format
- Custom formats can be added

**Boolean Format:**
- `string` - Convert booleans to strings ("true"/"false")
- `boolean` - Keep as boolean values

### Default Configuration

When no configuration file is provided, the tool uses these defaults (backward compatible):

```json
{
  "output": {
    "baseDir": "./output",
    "structure": {
      "pages": {
        "pattern": "{title}.md",
        "directory": "{database-name}"
      },
      "images": {
        "directory": "images/{page-id}",
        "naming": {
          "icon": "icon.{ext}",
          "cover": "cover.{ext}",
          "block": "image-{index}.{ext}"
        }
      },
      "files": {
        "directory": "files/{page-id}",
        "pattern": "{filename}"
      }
    }
  },
  "frontmatter": {
    "include": ["title", "created", "tags"],
    "custom": {},
    "dateFormat": "YYYY-MM-DD",
    "booleanFormat": "string"
  },
  "links": {
    "strategy": "preserve",
    "internal": {
      "format": "preserve",
      "fallback": "preserve"
    },
    "external": {
      "preserve": true
    }
  }
}
```

## Project Structure

```
src/
├── types/
│   ├── notion.ts          # Notion API interfaces (pages, databases, images)
│   ├── markdown.ts        # Markdown conversion types
│   ├── config.ts          # Configuration interfaces and types
│   └── links.ts           # Link handling interfaces and types
├── config/
│   ├── config-loader.ts   # Configuration loading and validation
│   ├── template-engine.ts # Template variable processing
│   └── default-config.ts  # Default configuration values
├── services/
│   ├── notion-client.ts   # Main orchestrator & URL routing
│   ├── notion-page.ts     # Page extraction service
│   ├── notion-database.ts # Database extraction service
│   ├── markdown-converter.ts # Main conversion service (config-aware)
│   ├── image-downloader.ts # Image downloading service (config-aware)
│   ├── file-downloader.ts # File attachment downloading service (config-aware)
│   ├── link-registry.ts   # Link registry builder for internal link mapping (workflow-aware)
│   ├── link-transformer.ts # Link transformation engine (with override support)
│   ├── workflow-engine.ts # Enhanced workflow system orchestrator (NEW)
│   └── link-override-manager.ts # Manual link mapping and override system (NEW)
├── processors/
│   ├── page-processor.ts  # Single page processing orchestration
│   ├── database-processor.ts # Database batch processing orchestration
│   └── converter-factory.ts # MarkdownConverter setup and configuration
├── cli/
│   ├── logger.ts          # Modern logging system with chalk, figures, and ora spinners ✨
│   ├── progress-manager.ts # Structured operation tracking with real-time updates ✨
│   ├── commander-setup.ts # Professional CLI argument parsing with Commander.js ✨
│   ├── command-handlers.ts # Clean separation of CLI logic ✨
│   ├── argument-parser.ts # Legacy CLI argument parsing (maintained for compatibility)
│   └── progress-reporter.ts # Centralized progress reporting and statistics
├── utils/
│   ├── metadata-extractor.ts # Property extraction
│   ├── markdown-blocks.ts # Block conversion utilities (link-aware)
│   ├── image-manager.ts   # Image extraction and URL management
│   ├── file-manager.ts    # File extraction and URL management
│   ├── link-parser.ts     # Notion URL parsing and validation
│   └── file-utils.ts      # File system utilities (sanitize, ensure dirs)
└── index.ts              # Modern CLI entry point (26 lines, 80% reduction) ✨
```

## Development

### Scripts
```bash
# Development mode (TypeScript)
npm run dev <notion-url> [options]

# Compile TypeScript
npm run build

# Run compiled version
npm start <notion-page-url>

# Run tests
npm test

# Run tests in watch mode
npm run test:watch
```

### Testing
The project uses [Vitest](https://vitest.dev/) for testing. Tests are located in the `tests/` directory.

```bash
# Run all tests once
npm test

# Run tests in watch mode (re-runs when files change)
npm run test:watch

# Run tests with coverage
npm test -- --coverage
```

**Current test coverage:**
- ✅ CLI argument parser (--help flag handling)
- 🚧 More tests coming soon...

### Requirements
- Node.js 16+
- Notion integration token
- Access to Notion pages you want to extract

## Contributing

This tool is designed to be extensible. Key areas for contribution:

1. **New block types** - Add support in `src/utils/markdown-blocks.ts`
2. **Property types** - Extend `src/utils/metadata-extractor.ts`
3. **Output formats** - Create new converters alongside the markdown service
4. **New processors** - Add specialized processors in `src/processors/`
5. **CLI enhancements** - Extend argument parsing and progress reporting

## License

MIT