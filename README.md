# Notion Migration Tool

A TypeScript tool for extracting data from Notion pages and preparing it for migration to other platforms like Obsidian.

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

Extract a single Notion page:
```bash
npm run dev <notion-page-url>
```

Example:
```bash
npm run dev https://www.notion.so/your-workspace/Page-Title-123abc
```

## Features

- ✅ Extract complete page hierarchy with nested blocks
- ✅ Preserve page metadata (title, dates, properties)
- ✅ Handle all block types supported by Notion API
- ✅ Beautiful console logging with consola
- 🚧 Markdown conversion (planned)
- 🚧 Obsidian vault integration (planned)

## Project Structure

```
src/
├── types/notion.ts        # TypeScript interfaces
├── services/notion-client.ts # Notion API wrapper
└── index.ts              # Main CLI entry point
```

## Requirements

- Node.js 16+
- Notion integration token
- Access to Notion pages you want to extract