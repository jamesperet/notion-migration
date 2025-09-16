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
│   │   ├── markdown-converter.ts  # Main markdown conversion service
│   │   └── image-downloader.ts    # Image downloading and management service
│   ├── utils/
│   │   ├── metadata-extractor.ts  # Extract metadata from Notion properties
│   │   ├── markdown-blocks.ts     # Convert Notion blocks to markdown
│   │   └── image-manager.ts       # Image extraction and URL management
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
- **NotionImage**: Image metadata with original URL, local path, filename, and type
- **NotionPage**: Complete page structure with metadata, blocks array, and images collection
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
- **extractIconImage()**: Extracts page icon (emoji or custom image)
- **extractCoverImage()**: Extracts page cover image
- **extractPageIdFromUrl()**: Parses page URLs to get the page ID
- Handles TypeScript union types from Notion API responses
- Integrates with ImageManager for comprehensive image extraction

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
- **setImageDownloader()**: Configures image downloading with output directory and options
- **extractMetadata()**: Extracts structured metadata from Notion page properties
- **generateYamlFrontMatter()**: Creates YAML front matter from metadata (includes image paths)
- **convertBlocksToMarkdown()**: Converts Notion blocks to markdown content with local image paths
- Integrates with ImageDownloader for automatic image processing

### `src/services/image-downloader.ts`
- **ImageDownloader class**: HTTP-based image downloading service
- **downloadImage()**: Downloads individual images with error handling and retry logic
- **downloadImages()**: Batch downloads multiple images for a page
- **ensureDirectoryExists()**: Creates organized directory structure for images
- **getImageFormat()**: Detects image format from URL for proper file extensions
- **generateImageFilename()**: Creates consistent filenames for different image types
- Supports timeout configuration and existing file skip options

### `src/utils/image-manager.ts`
- **ImageManager class**: Central coordinator for image operations
- **createImageFromBlock()**: Converts image blocks to NotionImage objects
- **createImageFromIcon()**: Extracts page icon images
- **createImageFromCover()**: Extracts page cover images
- **extractImagesFromBlocks()**: Recursively finds all images in block tree
- **findImageByOriginalUrl()**: URL-to-image mapping for path substitution
- **getImageLocalPath()**: Returns local paths for markdown generation
- Tracks processed URLs to avoid duplicates

### `src/utils/metadata-extractor.ts`
- **extractMetadata()**: Main function to extract structured metadata from NotionPage
- **extractNotionProperties()**: Converts Notion properties to clean key-value pairs
- **extractPropertyValue()**: Handles all Notion property types (text, date, select, etc.)
- **formatDate()**: Normalizes dates to ISO format

### `src/utils/markdown-blocks.ts`
- **convertBlocksToMarkdown()**: Main function for converting block arrays with image support
- **convertSingleBlock()**: Handles individual block conversion with nesting
- **convertImage()**: Converts image blocks with local path substitution
- **convertRichText()**: Processes Notion rich text with formatting (bold, italic, links)
- Supports all major block types: headings, lists, code, quotes, images, embeds, etc.
- Automatically uses local image paths when available

### `src/index.ts`
- CLI entry point that takes any Notion URL as argument (page or database)
- Supports image processing CLI flags: --skip-images, --skip-existing
- Loads environment variables with dotenv
- Creates NotionClient instance and extracts data using unified interface
- Handles both page and database results with type checking
- For pages: Converts to markdown and saves to output directory with optional image downloading
- For databases: Lists all pages with URLs for manual conversion
- Comprehensive error handling and argument validation
- Progress reporting for image downloads

## Dependencies
- `@notionhq/client` - Official Notion JavaScript SDK v5.1.0
- `axios` - HTTP client for image downloads
- `consola` - Beautiful console logger with fancy output
- `dotenv` - Load environment variables from .env file
- `js-yaml` + `@types/js-yaml` - YAML front matter generation
- `typescript` + `@types/node` + `ts-node` - TypeScript development

## Scripts
- `npm run dev <notion-url> [options]` - Run with ts-node for development (supports pages and databases)
  - `--skip-images` - Skip downloading images for faster processing
  - `--skip-existing` - Skip downloading images that already exist locally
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
- ✅ **Complete image handling system (icons, covers, block images)**
- ✅ **Automatic image downloading with local path rewriting**
- ✅ **CLI options for image processing control**
- ✅ **Organized image directory structure (output/images/[page-id]/)**
- ✅ **Error handling and retry logic for image downloads**
- 🚧 No Obsidian integration yet
- 🚧 No batch processing of database pages

## Image Handling Implementation Details

### **Complete Image System Architecture**
The image handling system is now fully implemented with the following components:

#### **Core Image Processing Flow**
1. **Extraction**: `ImageManager` extracts all images during page processing
2. **Download**: `ImageDownloader` downloads images with HTTP client and error handling
3. **Organization**: Creates structured directories (`output/images/[page-id]/`)
4. **Conversion**: `MarkdownConverter` updates page objects with local paths
5. **Integration**: CLI provides user control and progress reporting

#### **Image Types Supported**
- **Page Icons**: Custom images or emoji (emoji skipped, custom downloaded)
- **Page Covers**: Full-width header images
- **Block Images**: All images within page content blocks
- **Nested Images**: Images in nested blocks and hierarchies

#### **File Organization**
```
output/
├── pages/
│   └── [sanitized-title].md
└── images/
    └── [page-id]/
        ├── icon.[ext]      # Page icon
        ├── cover.[ext]     # Page cover
        └── image-N.[ext]   # Block images
```

#### **URL Path Management**
- Original Notion URLs are replaced with relative local paths
- Paths are portable across systems (using forward slashes)
- Markdown references: `![caption](images/page-id/filename.ext)`
- YAML frontmatter includes: `icon: images/page-id/icon.ext`

#### **Error Handling & Resilience**
- Graceful fallback when images can't be downloaded
- Original URLs preserved if download fails
- HTTP timeout and retry logic
- Skip existing files option for incremental updates
- User-Agent headers to prevent blocking

#### **CLI Integration**
- `--skip-images`: Fast processing without image downloads
- `--skip-existing`: Incremental updates (skip existing files)
- Progress reporting: "Images downloaded: X/Y"
- Image count and type reporting in console output

### **Technical Implementation Notes**
- **TypeScript**: Full type safety with `NotionImage` interface
- **Async Processing**: Parallel image downloads within pages
- **Memory Efficient**: Streaming downloads for large images
- **URL Deduplication**: Prevents downloading same image multiple times
- **Format Detection**: Automatic file extension based on URL/headers

## Next Development Steps
1. Add batch processing for database pages (convert multiple pages at once)
2. Create Obsidian vault integration with proper image linking
3. Add filtering and sorting options for database queries
4. Implement advanced configuration file support
5. Add support for database views and filters
6. Add support for other media types (videos, files, attachments)
7. Implement image optimization and format conversion
8. Add progress bars for large image download operations

## Architecture Notes
- **Service-oriented design**: Clean separation between page extraction, database extraction, markdown conversion, and image handling
- **URL routing**: Intelligent detection of content type based on API responses
- **Pagination handling**: Robust support for large databases with progress tracking
- **Image management**: Comprehensive system for extracting, downloading, and organizing images
- **Type safety**: Comprehensive TypeScript interfaces for all Notion data structures
- **Error handling**: Graceful handling of permissions, API limits, invalid URLs, and image download failures
- **Extensibility**: Modular design allows easy addition of new services and converters
- **Path management**: Relative path conversion for portable markdown files