# Claude Development Notes

## Project Structure
```
notion-migration/
├── src/
│   ├── types/
│   │   └── notion.ts              # TypeScript interfaces for Notion data
│   ├── services/
│   │   └── notion-client.ts       # Notion API wrapper class
│   ├── utils/                     # Helper utilities (empty for now)
│   └── index.ts                   # Main CLI entry point
├── output/                        # Generated files directory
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

### `src/services/notion-client.ts`
- **NotionClient class**: Main wrapper around @notionhq/client
- **extractPageFromUrl()**: Takes Notion URL, extracts page ID, fetches complete page data
- **extractPageIdFromUrl()**: Parses Notion URLs to get the page ID
- **getAllBlocks()**: Recursively fetches all blocks including nested children
- **extractTitle()**: Finds title property from page properties
- Handles TypeScript union types from Notion API responses

### `src/index.ts`
- CLI entry point that takes page URL as argument
- Loads environment variables with dotenv
- Creates NotionClient instance and extracts page
- Outputs JSON result (currently commented out)
- Basic error handling and argument validation

## Dependencies
- `@notionhq/client` - Official Notion JavaScript SDK v5.1.0
- `consola` - Beautiful console logger with fancy output
- `dotenv` - Load environment variables from .env file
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
- 🚧 No markdown conversion yet
- 🚧 No file output yet
- 🚧 No Obsidian integration yet

## Next Development Steps
1. Add markdown conversion utilities in `src/utils/`
2. Implement file writing to output directory
3. Add support for multiple pages/databases
4. Handle attachments and media files
5. Create Obsidian vault integration