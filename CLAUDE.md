# Claude Development Notes

## Project Structure
```
notion-migration/
├── src/
│   ├── types/
│   │   ├── notion.ts              # TypeScript interfaces for Notion data (pages & databases)
│   │   └── markdown.ts            # TypeScript interfaces for markdown conversion
│   ├── services/
│   │   ├── notion-client.ts       # Main orchestrator and URL routing service
│   │   ├── notion-page.ts         # Page extraction service
│   │   ├── notion-database.ts     # Database extraction service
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
- **NotionDatabase**: Database structure with metadata and pages array
- **NotionDatabasePage**: Page summary within a database (without full content)
- **NotionResult**: Union type for page or database results
- Simple interfaces to type the Notion API responses

### `src/types/markdown.ts`
- **PageMetadata**: Structured metadata extracted from Notion pages
- **MarkdownConversionOptions**: Configuration options for markdown conversion
- **ConvertedMarkdown**: Result object containing front matter, content, and full document

### `src/services/notion-client.ts`
- **NotionClient class**: Main orchestrator for URL routing and service coordination
- **extractFromUrl()**: Takes any Notion URL, detects type (page/database), routes to appropriate service
- **extractIdFromUrl()**: Parses Notion URLs to get the ID
- Routes page URLs to NotionPageService and database URLs to NotionDatabaseService
- Implements try-catch logic to detect database vs page URLs automatically
- Clean separation of concerns with service delegation

### `src/services/notion-page.ts`
- **NotionPageService class**: Dedicated page extraction service
- **extractPageFromUrl()**: Takes Notion page URL, extracts page ID, fetches complete page data
- **getAllBlocks()**: Recursively fetches all blocks including nested children
- **extractTitle()**: Finds title property from page properties
- **extractPageIdFromUrl()**: Parses page URLs to get the page ID
- Handles TypeScript union types from Notion API responses

### `src/services/notion-database.ts`
- **NotionDatabaseService class**: Dedicated database extraction service
- **extractDatabaseFromUrl()**: Takes database URL, extracts all pages with pagination
- **extractDatabaseIdFromUrl()**: Parses database URLs to get the database ID
- **extractDatabaseTitle()**: Extracts database title from database details
- Implements pagination to fetch ALL pages (not just first 100)
- Uses direct HTTP API calls to work around SDK limitations
- Progress tracking for large databases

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
- CLI entry point that takes any Notion URL as argument (page or database)
- Loads environment variables with dotenv
- Creates NotionClient instance and extracts data using unified interface
- Handles both page and database results with type checking
- For pages: Converts to markdown and saves to output directory
- For databases: Lists all pages with URLs for manual conversion
- Comprehensive error handling and argument validation

## Dependencies
- `@notionhq/client` - Official Notion JavaScript SDK v5.1.0
- `consola` - Beautiful console logger with fancy output
- `dotenv` - Load environment variables from .env file
- `js-yaml` + `@types/js-yaml` - YAML front matter generation
- `typescript` + `@types/node` + `ts-node` - TypeScript development

## Scripts
- `npm run dev <notion-url>` - Run with ts-node for development (supports pages and databases)
- `npm run build` - Compile TypeScript to dist/
- `npm start` - Run compiled JavaScript

## Environment Variables
Required in `.env`:
- `NOTION_TOKEN` - Notion integration token (starts with `secret_`)

## Current State
- ✅ Individual page extraction working
- ✅ **Database extraction with full pagination support**
- ✅ **Automatic URL type detection (page vs database)**
- ✅ **Modular service architecture with clean separation**
- ✅ Recursive block fetching
- ✅ TypeScript type safety with comprehensive interfaces
- ✅ Error handling and logging
- ✅ Markdown conversion with YAML front matter
- ✅ File output to organized directory structure
- ✅ Support for all major Notion block types
- ✅ Metadata extraction from Notion properties
- ✅ Rich text formatting (bold, italic, links, code)
- ✅ Nested blocks and lists
- ✅ **Progress tracking for large database extractions**
- 🚧 No Obsidian integration yet
- 🚧 No batch processing of database pages
- 🚧 No media file downloads

## Next Development Steps
1. Add batch processing for database pages (convert multiple pages at once)
2. Handle attachments and media files download
3. Create Obsidian vault integration
4. Add filtering and sorting options for database queries
5. Implement advanced configuration file support
6. Add support for database views and filters

## Architecture Notes
- **Service-oriented design**: Clean separation between page extraction, database extraction, and markdown conversion
- **URL routing**: Intelligent detection of content type based on API responses
- **Pagination handling**: Robust support for large databases with progress tracking
- **Type safety**: Comprehensive TypeScript interfaces for all Notion data structures
- **Error handling**: Graceful handling of permissions, API limits, and invalid URLs
- **Extensibility**: Modular design allows easy addition of new services and converters