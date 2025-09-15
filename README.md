# Notion to Markdown Migration Tool

A comprehensive TypeScript tool for converting Notion pages to markdown files with YAML front matter. Perfect for migrating to static site generators, Obsidian, or any markdown-based system.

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

4. **Share pages with integration**
   - Open the Notion page you want to extract
   - Click "Share" → "Invite"
   - Add your integration with read access

## Usage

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

## Features

### ✅ Implemented
- **Complete page extraction** - Recursively fetches all blocks including nested children
- **Markdown conversion** - Converts all major Notion block types to markdown
- **YAML front matter** - Generates structured metadata headers
- **Rich text support** - Preserves bold, italic, strikethrough, code, and links
- **Nested content** - Handles nested lists, blocks, and hierarchies
- **Property extraction** - Converts all Notion property types to metadata
- **File organization** - Sanitized filenames and organized output directory
- **Type safety** - Full TypeScript support with comprehensive interfaces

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
- Batch processing of multiple pages
- Database/collection support
- Media file downloads
- Obsidian vault integration
- Progress tracking for large migrations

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
│   ├── notion.ts          # Notion API interfaces
│   └── markdown.ts        # Markdown conversion types
├── services/
│   ├── notion-client.ts   # Notion API wrapper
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