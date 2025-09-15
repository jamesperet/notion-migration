# Notion to Markdown Migration Tool

A comprehensive TypeScript tool for converting Notion pages and databases to markdown files with YAML front matter. Perfect for migrating to static site generators, Obsidian, or any markdown-based system.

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

## Usage

### Individual Pages
Convert a Notion page to markdown:
```bash
npm run dev <notion-page-url>
```

Example:
```bash
npm run dev https://www.notion.so/your-workspace/Page-Title-123abc
```

The tool will:
1. Extract the complete page content from Notion
2. Convert all blocks to markdown format
3. Generate YAML front matter with page metadata
4. Save the markdown file to the `output/` directory

### Databases
Extract all pages from a Notion database:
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

**Database Output Example:**
```
✔ Extracted database: My Database (121 pages)
ℹ Pages found: 121
ℹ Database extraction completed. Use individual page URLs to convert specific pages to markdown.
ℹ 1. Page ID: abc123 - URL: https://www.notion.so/Page-1-abc123
ℹ 2. Page ID: def456 - URL: https://www.notion.so/Page-2-def456
...
```

## Features

### ✅ Implemented
- **Complete page extraction** - Recursively fetches all blocks including nested children
- **Database discovery** - Extracts all pages from Notion databases with pagination support
- **Automatic URL detection** - Intelligently detects page vs database URLs
- **Markdown conversion** - Converts all major Notion block types to markdown
- **YAML front matter** - Generates structured metadata headers
- **Rich text support** - Preserves bold, italic, strikethrough, code, and links
- **Nested content** - Handles nested lists, blocks, and hierarchies
- **Property extraction** - Converts all Notion property types to metadata
- **File organization** - Sanitized filenames and organized output directory
- **Type safety** - Full TypeScript support with comprehensive interfaces
- **Modular architecture** - Clean separation between page and database services

### 📝 Supported Block Types
- Headings (H1, H2, H3)
- Paragraphs with rich text formatting
- Bulleted and numbered lists
- Todo/checkbox items
- Code blocks with syntax highlighting
- Quotes and callouts
- Images and embeds
- Bookmarks and links
- Dividers
- Tables (basic support)

### 🚧 Planned Features
- Batch processing of database pages
- Media file downloads
- Obsidian vault integration
- Advanced filtering and sorting for database queries

## Output Example

Generated markdown files include YAML front matter with extracted metadata:

```markdown
---
title: My Notion Page
created: 2024-01-15
updated: 2024-01-20
notion_url: https://www.notion.so/page-id
notion_id: abc123def456
tags: [example, migration]
---

# My Notion Page

This is a paragraph with **bold text**, *italic text*, and [a link](https://example.com).

## Code Example

```javascript
console.log('Hello from Notion!');
```

- Bulleted list item
- Another item
  - Nested item

## Project Structure

```
src/
├── types/
│   ├── notion.ts          # Notion API interfaces (pages & databases)
│   └── markdown.ts        # Markdown conversion types
├── services/
│   ├── notion-client.ts   # Main orchestrator & URL routing
│   ├── notion-page.ts     # Page extraction service
│   ├── notion-database.ts # Database extraction service
│   └── markdown-converter.ts # Main conversion service
├── utils/
│   ├── metadata-extractor.ts # Property extraction
│   └── markdown-blocks.ts # Block conversion utilities
└── index.ts              # CLI entry point
```

## Development

### Build and Test
```bash
# Compile TypeScript
npm run build

# Run compiled version
npm start <notion-page-url>
```

### Requirements
- Node.js 16+
- Notion integration token
- Access to Notion pages you want to extract

## Contributing

This tool is designed to be extensible. Key areas for contribution:

1. **New block types** - Add support in `src/utils/markdown-blocks.ts`
2. **Property types** - Extend `src/utils/metadata-extractor.ts`
3. **Output formats** - Create new converters alongside the markdown service
4. **Batch processing** - Add multi-page support to the CLI

## License

MIT