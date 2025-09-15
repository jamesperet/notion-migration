# Claude Development Notes

## Project Structure
```
notion-migration/
├── src/
│   ├── types/
│   │   ├── notion.ts              # TypeScript interfaces for Notion data
│   │   └── markdown.ts            # TypeScript interfaces for markdown conversion
│   ├── services/
│   │   ├── notion-client.ts       # Notion API wrapper class
│   │   └── markdown-converter.ts  # Main markdown conversion service
│   ├── utils/
│   │   ├── metadata-extractor.ts  # Extract metadata from Notion properties
│   │   └── markdown-blocks.ts     # Convert Notion blocks to markdown
│   └── index.ts                   # Main CLI entry point
├── output/                        # Generated markdown files directory
├── node_modules/                  # Dependencies
├── .env                          # Environment variables (gitignored)
├── .env.example                  # Environment template
├── .gitignore                    # Git ignore rules
├── package.json                  # Project config and dependencies
├── package-lock.json             # Locked dependency versions
├── tsconfig.json                 # TypeScript configuration
├── CLAUDE.md                     # This file - Claude development notes
└── README.md                     # User documentation
```

## File Explanations

### `src/types/notion.ts`
- **NotionBlock**: Basic block structure with id, type, content, and optional children
- **NotionPage**: Complete page structure with metadata and blocks array
- Simple interfaces to type the Notion API responses

### `src/types/markdown.ts`
- **PageMetadata**: Structured metadata extracted from Notion pages
- **MarkdownConversionOptions**: Configuration options for markdown conversion
- **ConvertedMarkdown**: Result object containing front matter, content, and full document

### `src/services/notion-client.ts`
- **NotionClient class**: Main wrapper around @notionhq/client
- **extractPageFromUrl()**: Takes Notion URL, extracts page ID, fetches complete page data
- **extractPageIdFromUrl()**: Parses Notion URLs to get the page ID
- **getAllBlocks()**: Recursively fetches all blocks including nested children
- **extractTitle()**: Finds title property from page properties
- Handles TypeScript union types from Notion API responses

### `src/services/markdown-converter.ts`
- **MarkdownConverter class**: Main orchestrator for markdown conversion
- **convertPageToMarkdown()**: Converts NotionPage to structured markdown with options
- **extractMetadata()**: Extracts structured metadata from Notion page properties
- **generateYamlFrontMatter()**: Creates YAML front matter from metadata
- **convertBlocksToMarkdown()**: Converts Notion blocks to markdown content

### `src/utils/metadata-extractor.ts`
- **extractMetadata()**: Main function to extract structured metadata from NotionPage
- **extractNotionProperties()**: Converts Notion properties to clean key-value pairs
- **extractPropertyValue()**: Handles all Notion property types (text, date, select, etc.)
- **formatDate()**: Normalizes dates to ISO format

### `src/utils/markdown-blocks.ts`
- **convertBlocksToMarkdown()**: Main function for converting block arrays
- **convertSingleBlock()**: Handles individual block conversion with nesting
- **convertRichText()**: Processes Notion rich text with formatting (bold, italic, links)
- Supports all major block types: headings, lists, code, quotes, images, embeds, etc.

### `src/index.ts`
- CLI entry point that takes page URL as argument
- Loads environment variables with dotenv
- Creates NotionClient instance and extracts page
- Converts page to markdown using MarkdownConverter
- Writes markdown files to output directory with sanitized filenames
- Basic error handling and argument validation

## Dependencies
- `@notionhq/client` - Official Notion JavaScript SDK v5.1.0
- `consola` - Beautiful console logger with fancy output
- `dotenv` - Load environment variables from .env file
- `js-yaml` + `@types/js-yaml` - YAML front matter generation
- `typescript` + `@types/node` + `ts-node` - TypeScript development

## Scripts
- `npm run dev <notion-url>` - Run with ts-node for development
- `npm run build` - Compile TypeScript to dist/
- `npm start` - Run compiled JavaScript

## Environment Variables
Required in `.env`:
- `NOTION_TOKEN` - Notion integration token (starts with `secret_`)

## Current State
- ✅ Basic page extraction working
- ✅ Recursive block fetching
- ✅ TypeScript type safety
- ✅ Error handling and logging
- ✅ Markdown conversion with YAML front matter
- ✅ File output to organized directory structure
- ✅ Support for all major Notion block types
- ✅ Metadata extraction from Notion properties
- ✅ Rich text formatting (bold, italic, links, code)
- ✅ Nested blocks and lists
- 🚧 No Obsidian integration yet
- 🚧 No batch processing of multiple pages
- 🚧 No database/collection support

## Next Development Steps
1. Add support for multiple pages/databases
2. Handle attachments and media files download
3. Create Obsidian vault integration
4. Add batch processing capabilities
5. Implement progress tracking for large migrations
6. Add configuration file support for custom options