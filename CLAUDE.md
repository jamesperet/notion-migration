# Claude Development Notes

## Project Structure
```
notion-migration/
├── src/
│   ├── types/
│   │   ├── notion.ts              # TypeScript interfaces for Notion data (pages, databases, images & files)
│   │   └── markdown.ts            # TypeScript interfaces for markdown conversion
│   ├── services/
│   │   ├── notion-client.ts       # Main orchestrator and URL routing service
│   │   ├── notion-page.ts         # Page extraction service
│   │   ├── notion-database.ts     # Database extraction service
│   │   ├── markdown-converter.ts  # Main markdown conversion service
│   │   ├── image-downloader.ts    # Image downloading and management service
│   │   └── file-downloader.ts     # File attachment downloading service
│   ├── processors/
│   │   ├── page-processor.ts      # Single page processing orchestration
│   │   ├── database-processor.ts  # Database batch processing orchestration
│   │   └── converter-factory.ts   # MarkdownConverter setup and configuration
│   ├── cli/
│   │   ├── argument-parser.ts     # CLI argument parsing and validation
│   │   └── progress-reporter.ts   # Centralized progress reporting and statistics
│   ├── utils/
│   │   ├── metadata-extractor.ts  # Extract metadata from Notion properties
│   │   ├── markdown-blocks.ts     # Convert Notion blocks to markdown
│   │   ├── image-manager.ts       # Image extraction and URL management
│   │   ├── file-manager.ts        # File extraction and URL management
│   │   └── file-utils.ts          # File system utilities (sanitize, ensure dirs)
│   └── index.ts                   # Slim CLI orchestrator (54 lines)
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
- **NotionFile**: File attachment metadata with original URL, local path, filename, type, and caption
- **NotionPage**: Complete page structure with metadata, blocks array, images, and files collections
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
- Integrates with ImageManager and FileManager for comprehensive asset extraction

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
- **setFileDownloader()**: Configures file downloading with output directory and options
- **extractMetadata()**: Extracts structured metadata from Notion page properties
- **generateYamlFrontMatter()**: Creates YAML front matter from metadata (includes image paths)
- **convertBlocksToMarkdown()**: Converts Notion blocks to markdown content with local image and file paths
- Integrates with ImageDownloader and FileDownloader for automatic asset processing

### `src/services/image-downloader.ts`
- **ImageDownloader class**: HTTP-based image downloading service
- **downloadImage()**: Downloads individual images with error handling and retry logic
- **downloadImages()**: Batch downloads multiple images for a page
- **ensureDirectoryExists()**: Creates organized directory structure for images
- **getImageFormat()**: Detects image format from URL for proper file extensions
- **generateImageFilename()**: Creates consistent filenames for different image types
- Supports timeout configuration and existing file skip options

### `src/services/file-downloader.ts`
- **FileDownloader class**: HTTP-based file attachment downloading service
- **downloadFile()**: Downloads individual files with error handling and retry logic
- **downloadFiles()**: Batch downloads multiple files for a page
- **ensureDirectoryExists()**: Creates organized directory structure for files
- **getFileFormat()**: Detects file format from URL for proper file extensions
- **generateFilename()**: Creates consistent filenames from URL, caption, or fallback names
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

### `src/utils/file-manager.ts`
- **FileManager class**: Central coordinator for file operations
- **createFileFromBlock()**: Converts file blocks to NotionFile objects
- **createFileFromFileBlock()**: Extracts file attachment blocks
- **createFileFromEmbed()**: Extracts files from embed blocks
- **extractFilesFromBlocks()**: Recursively finds all files in block tree
- **isFileEmbed()**: Detects file URLs in embed blocks
- **generateFilename()**: Creates consistent filenames from URLs and captions
- **findFileByOriginalUrl()**: URL-to-file mapping for path substitution
- Tracks processed URLs to avoid duplicates

### `src/utils/metadata-extractor.ts`
- **extractMetadata()**: Main function to extract structured metadata from NotionPage
- **extractNotionProperties()**: Converts Notion properties to clean key-value pairs
- **extractPropertyValue()**: Handles all Notion property types (text, date, select, etc.)
- **formatDate()**: Normalizes dates to ISO format

### `src/utils/markdown-blocks.ts`
- **convertBlocksToMarkdown()**: Main function for converting block arrays with image and file support
- **convertSingleBlock()**: Handles individual block conversion with nesting
- **convertImage()**: Converts image blocks with local path substitution
- **convertEmbed()**: Converts embed and file blocks with local path substitution and captions
- **convertBookmark()**: Improved bookmark conversion with domain-based titles and separate caption paragraphs
- **convertRichText()**: Processes Notion rich text with formatting (bold, italic, links)
- Supports all major block types: headings, lists, code, quotes, images, files, embeds, etc.
- Automatically uses local image and file paths when available

### `src/cli/argument-parser.ts`
- **parseArguments()**: CLI argument parsing with validation and help text
- **CLIOptions interface**: Typed configuration options for processing
- **ParsedArguments interface**: Return type with URL and options
- Supports all CLI flags: --skip-images, --skip-files, --skip-existing, --download-all-pages
- Clean error messages and usage instructions

### `src/cli/progress-reporter.ts`
- **ProgressReporter class**: Centralized progress reporting and statistics
- **ProcessingStats interface**: Structured statistics for batch processing
- Consistent reporting methods for page processing, batch operations, and file downloads
- Status reporting for images, files, and processing progress
- Database extraction summary and final statistics

### `src/processors/page-processor.ts`
- **PageProcessor class**: Single page processing orchestration
- **processPage()**: Complete page processing with download management
- **PageProcessingResult interface**: Return statistics for processed page
- Integrates with ConverterFactory for consistent converter setup
- Handles file output and progress reporting

### `src/processors/database-processor.ts`
- **DatabaseProcessor class**: Database batch processing orchestration
- **processDatabasePages()**: Complete database processing with pagination
- Creates organized directory structure for database pages
- Comprehensive error handling with continued processing
- Batch statistics tracking and final reporting

### `src/processors/converter-factory.ts`
- **ConverterFactory class**: MarkdownConverter setup and configuration
- **createConverter()**: Creates configured MarkdownConverter instances
- **createConverterOptions()**: Generates MarkdownConverterOptions from CLI options
- Eliminates code duplication between page and database processors
- Centralized downloader configuration

### `src/utils/file-utils.ts`
- **ensureDirectoryExists()**: Creates directories recursively if they don't exist
- **sanitizeFilename()**: Cleans filenames for cross-platform compatibility
- Extracted utilities used across multiple modules

### `src/index.ts` (Refactored)
- **Slim orchestrator (54 lines)**: 79% reduction from original 264 lines
- CLI entry point that delegates to specialized processors
- Environment variable loading and validation
- Error handling and exit code management
- Clean separation between CLI concerns and business logic

## Dependencies
- `@notionhq/client` - Official Notion JavaScript SDK v5.1.0
- `axios` - HTTP client for image and file downloads
- `consola` - Beautiful console logger with fancy output
- `dotenv` - Load environment variables from .env file
- `js-yaml` + `@types/js-yaml` - YAML front matter generation
- `typescript` + `@types/node` + `ts-node` - TypeScript development

## Scripts
- `npm run dev <notion-url> [options]` - Run with ts-node for development (supports pages and databases)
  - `--download-all-pages` - For databases: download all pages as markdown (batch processing)
  - `--skip-images` - Skip downloading images for faster processing
  - `--skip-files` - Skip downloading files/attachments for faster processing
  - `--skip-existing` - Skip downloading files that already exist locally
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
- ✅ **Refactored modular CLI architecture (79% reduction in main file size)**
- ✅ Recursive block fetching
- ✅ TypeScript type safety with comprehensive interfaces
- ✅ Error handling and logging
- ✅ Markdown conversion with YAML front matter and automatic H1 titles
- ✅ File output to organized directory structure
- ✅ Support for all major Notion block types
- ✅ Metadata extraction from Notion properties
- ✅ Rich text formatting (bold, italic, links, code)
- ✅ Nested blocks and lists
- ✅ **Progress tracking for large database extractions**
- ✅ **Complete image handling system (icons, covers, block images)**
- ✅ **Complete file attachment system (PDFs, documents, etc.)**
- ✅ **Automatic image and file downloading with local path rewriting**
- ✅ **CLI options for image and file processing control**
- ✅ **Organized directory structure (output/images/[page-id]/, output/files/[page-id]/)**
- ✅ **Error handling and retry logic for image and file downloads**
- ✅ **Improved bookmark conversion with domain-based titles and caption paragraphs**
- ✅ **Database batch processing with --download-all-pages flag**
- ✅ **Centralized progress reporting and statistics tracking**
- ✅ **Processor-based architecture with single responsibility modules**
- 🚧 No Obsidian integration yet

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
├── [sanitized-title].md     # Markdown files
├── images/
│   └── [page-id]/
│       ├── icon.[ext]       # Page icon
│       ├── cover.[ext]      # Page cover
│       └── image-N.[ext]    # Block images
└── files/
    └── [page-id]/
        └── file-N.[ext]     # File attachments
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

## File Attachment Implementation Details

### **Complete File System Architecture**
The file attachment handling system is now fully implemented with the following components:

#### **Core File Processing Flow**
1. **Extraction**: `FileManager` extracts all files during page processing
2. **Download**: `FileDownloader` downloads files with HTTP client and error handling
3. **Organization**: Creates structured directories (`output/files/[page-id]/`)
4. **Conversion**: `MarkdownConverter` updates page objects with local paths
5. **Integration**: CLI provides user control and progress reporting

#### **File Types Supported**
- **File Blocks**: Direct file attachments in Notion (PDFs, documents, etc.)
- **Embed Blocks**: File URLs embedded as embed blocks
- **Document Formats**: PDFs, Word docs, Excel sheets, PowerPoint presentations
- **Archive Formats**: ZIP, RAR, TAR, GZ files
- **Text Files**: TXT and other text-based formats

#### **URL Path Management**
- Original Notion S3 URLs are replaced with relative local paths
- Paths are portable across systems (using forward slashes)
- Markdown references: `[filename.pdf](files/page-id/filename.pdf)`
- Caption support: File blocks with captions show filename as link text

#### **Error Handling & Resilience**
- Graceful fallback when files can't be downloaded
- Original URLs preserved if download fails
- HTTP timeout and retry logic
- Skip existing files option for incremental updates
- User-Agent headers to prevent blocking

#### **CLI Integration**
- `--skip-files`: Fast processing without file downloads
- `--skip-existing`: Incremental updates (skip existing files)
- Progress reporting: "Files downloaded: X/Y"
- File count and type reporting in console output

#### **Improved Bookmark Conversion**
- Domain-based titles when bookmark metadata is unavailable
- Separate caption paragraphs for descriptions
- Structure: `[Domain.com](URL)` followed by `Caption Text` paragraph

### **Technical Implementation Notes**
- **TypeScript**: Full type safety with `NotionFile` interface
- **Async Processing**: Parallel file downloads within pages
- **Memory Efficient**: Streaming downloads for large files
- **URL Deduplication**: Prevents downloading same file multiple times
- **Format Detection**: Automatic file extension based on URL/headers
- **Filename Generation**: Smart filename creation from URLs, captions, or fallbacks

## Next Development Steps
1. Create Obsidian vault integration with proper image and file linking
2. Add filtering and sorting options for database queries
3. Implement advanced configuration file support
4. Add support for database views and filters
5. Add support for other media types (videos, audio files, etc.)
6. Implement image optimization and format conversion
7. Add progress bars for large download operations

## Architecture Notes
- **Service-oriented design**: Clean separation between page extraction, database extraction, markdown conversion, image handling, and file handling
- **Processor-based architecture**: Dedicated processors for page and database operations with single responsibility
- **CLI separation**: Clean separation between CLI concerns (argument parsing, progress reporting) and business logic
- **Factory pattern**: ConverterFactory eliminates duplication and centralizes converter configuration
- **URL routing**: Intelligent detection of content type based on API responses
- **Pagination handling**: Robust support for large databases with progress tracking
- **Asset management**: Comprehensive system for extracting, downloading, and organizing images and files
- **Type safety**: Comprehensive TypeScript interfaces for all Notion data structures
- **Error handling**: Graceful handling of permissions, API limits, invalid URLs, and download failures
- **Extensibility**: Modular design allows easy addition of new services and converters
- **Path management**: Relative path conversion for portable markdown files
- **Content fidelity**: Improved block conversion maintaining structure and improving readability
- **Maintainability**: 79% reduction in main file size with focused, testable modules