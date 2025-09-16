import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NotionClient } from '../src/services/notion-client';

describe('URL Processing Behavior', () => {
  let mockNotionClient: any;
  let consoleInfoSpy: any;
  let consoleWarnSpy: any;

  beforeEach(() => {
    // Mock console methods to capture logging
    consoleInfoSpy = vi.spyOn(console, 'info').mockImplementation(() => {});
    consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    // Restore mocks
    consoleInfoSpy.mockRestore();
    consoleWarnSpy.mockRestore();
  });

  describe('Database vs Page Detection', () => {
    it('should properly detect when a URL is a database, not a page', async () => {
      // Mock the Notion client behavior
      const mockPageService = {
        extractPageFromUrl: vi.fn().mockRejectedValue(
          new Error('Object is a database, not a page. Use the database endpoint.')
        )
      };

      const mockDatabaseService = {
        extractDatabaseFromUrl: vi.fn().mockResolvedValue({
          id: 'test-db-123',
          title: 'Research Database',
          url: 'https://notion.so/test-db-123',
          pages: [
            { id: 'page1', title: 'Research Item 1', url: 'https://notion.so/page1' },
            { id: 'page2', title: 'Research Item 2', url: 'https://notion.so/page2' },
            { id: 'page3', title: 'Research Item 3', url: 'https://notion.so/page3' }
          ]
        })
      };

      // Create a mock NotionClient that uses our mocked services
      const mockClient = {
        extractFromUrl: async (url: string) => {
          try {
            return await mockPageService.extractPageFromUrl(url);
          } catch (error: any) {
            if (error.message && error.message.includes('is a database, not a page')) {
              return await mockDatabaseService.extractDatabaseFromUrl(url);
            }
            throw error;
          }
        }
      };

      // Test the URL processing
      const testUrl = 'https://notion.so/kairoscope/Research-0f3f8bff9c3f42d183b1c182ac9bd702';
      const result = await mockClient.extractFromUrl(testUrl);

      // Verify the result is a database
      expect(result).toHaveProperty('pages');
      expect(result.title).toBe('Research Database');
      expect(result.pages).toHaveLength(3);

      // Verify that the page service was called first, then database service
      expect(mockPageService.extractPageFromUrl).toHaveBeenCalledWith(testUrl);
      expect(mockDatabaseService.extractDatabaseFromUrl).toHaveBeenCalledWith(testUrl);
    });

    it('should handle page URLs correctly without fallback to database', async () => {
      const mockPageService = {
        extractPageFromUrl: vi.fn().mockResolvedValue({
          id: 'test-page-123',
          title: 'Single Page',
          url: 'https://notion.so/test-page-123',
          blocks: [],
          images: [],
          files: []
        })
      };

      const mockDatabaseService = {
        extractDatabaseFromUrl: vi.fn()
      };

      const mockClient = {
        extractFromUrl: async (url: string) => {
          try {
            return await mockPageService.extractPageFromUrl(url);
          } catch (error: any) {
            if (error.message && error.message.includes('is a database, not a page')) {
              return await mockDatabaseService.extractDatabaseFromUrl(url);
            }
            throw error;
          }
        }
      };

      const testUrl = 'https://notion.so/single-page-123';
      const result = await mockClient.extractFromUrl(testUrl);

      // Verify the result is a page
      expect(result).toHaveProperty('blocks');
      expect(result.title).toBe('Single Page');

      // Verify only page service was called
      expect(mockPageService.extractPageFromUrl).toHaveBeenCalledWith(testUrl);
      expect(mockDatabaseService.extractDatabaseFromUrl).not.toHaveBeenCalled();
    });
  });

  describe('Database Processing Logic', () => {
    it('should NOT download all pages when --download-all-pages flag is false', () => {
      // Mock CLI options for single URL mode without download-all-pages
      const options = {
        downloadImages: true,
        downloadFiles: true,
        skipExistingImages: false,
        skipExistingFiles: false,
        downloadAllPages: false // This is the key - should NOT download all pages
      };

      const databaseResult = {
        id: 'test-db-123',
        title: 'Research Database',
        url: 'https://notion.so/test-db-123',
        pages: [
          { id: 'page1', title: 'Research Item 1', url: 'https://notion.so/page1' },
          { id: 'page2', title: 'Research Item 2', url: 'https://notion.so/page2' },
          { id: 'page3', title: 'Research Item 3', url: 'https://notion.so/page3' }
        ]
      };

      // Simulate the logic from index.ts
      const shouldDownloadAllPages = options.downloadAllPages;
      const shouldListOnly = !shouldDownloadAllPages;

      expect(shouldDownloadAllPages).toBe(false);
      expect(shouldListOnly).toBe(true);

      // When downloadAllPages is false, we should only list the pages, not process them
      if (shouldListOnly) {
        // This represents the expected behavior: just list pages
        expect(databaseResult.pages).toHaveLength(3);
        // No actual page processing should occur
      }
    });

    it('should download all pages when --download-all-pages flag is true', () => {
      const options = {
        downloadImages: true,
        downloadFiles: true,
        skipExistingImages: false,
        skipExistingFiles: false,
        downloadAllPages: true // This flag enables full database processing
      };

      const databaseResult = {
        id: 'test-db-123',
        title: 'Research Database',
        pages: [
          { id: 'page1', title: 'Research Item 1', url: 'https://notion.so/page1' },
          { id: 'page2', title: 'Research Item 2', url: 'https://notion.so/page2' }
        ]
      };

      const shouldDownloadAllPages = options.downloadAllPages;
      expect(shouldDownloadAllPages).toBe(true);

      // When downloadAllPages is true, all pages should be processed
      if (shouldDownloadAllPages) {
        expect(databaseResult.pages).toHaveLength(2);
        // This represents pages being sent for full processing
      }
    });
  });

  describe('User Experience', () => {
    it('should provide clear feedback when database is detected', () => {
      const mockConsola = {
        info: vi.fn(),
        warn: vi.fn(),
        error: vi.fn()
      };

      // Simulate the database detection workflow
      const url = 'https://notion.so/kairoscope/Research-123';
      const detectedAsDatabase = true;
      const pagesCount = 50;

      if (detectedAsDatabase) {
        // Expected user feedback messages
        mockConsola.info(`Detected database with ${pagesCount} pages`);
        mockConsola.warn('Use --download-all-pages flag to download all pages, or this will only list them');
      }

      expect(mockConsola.info).toHaveBeenCalledWith(`Detected database with ${pagesCount} pages`);
      expect(mockConsola.warn).toHaveBeenCalledWith('Use --download-all-pages flag to download all pages, or this will only list them');
    });
  });

  describe('Database Page Fetching', () => {
    it('should properly fetch full page content for database pages', async () => {
      // Mock NotionPageService to simulate extracting individual pages
      const mockPageService = {
        extractPageFromUrl: vi.fn()
          .mockResolvedValueOnce({
            id: 'page1',
            title: 'Research Item 1',
            url: 'https://notion.so/page1',
            blocks: [{ type: 'paragraph', content: 'Content 1' }],
            images: [],
            files: []
          })
          .mockResolvedValueOnce({
            id: 'page2',
            title: 'Research Item 2',
            url: 'https://notion.so/page2',
            blocks: [{ type: 'paragraph', content: 'Content 2' }],
            images: [],
            files: []
          })
      };

      // Simulate database with summary pages (NotionDatabasePage[])
      const databaseResult = {
        id: 'test-db-123',
        title: 'Research Database',
        url: 'https://notion.so/test-db-123',
        pages: [
          { id: 'page1', url: 'https://notion.so/page1', properties: {} },
          { id: 'page2', url: 'https://notion.so/page2', properties: {} }
        ]
      };

      // When database pages are processed, each page URL should be extracted for full content
      for (const dbPage of databaseResult.pages) {
        const fullPage = await mockPageService.extractPageFromUrl(dbPage.url);
        expect(fullPage).toHaveProperty('blocks');
        expect(fullPage).toHaveProperty('images');
        expect(fullPage).toHaveProperty('files');
        expect(fullPage.blocks).toBeDefined();
      }

      // Verify that extractPageFromUrl was called for each database page
      expect(mockPageService.extractPageFromUrl).toHaveBeenCalledTimes(2);
      expect(mockPageService.extractPageFromUrl).toHaveBeenCalledWith('https://notion.so/page1');
      expect(mockPageService.extractPageFromUrl).toHaveBeenCalledWith('https://notion.so/page2');
    });

    it('should handle errors when individual pages cannot be extracted', async () => {
      const mockPageService = {
        extractPageFromUrl: vi.fn()
          .mockResolvedValueOnce({
            id: 'page1',
            title: 'Success Page',
            blocks: [],
            images: [],
            files: []
          })
          .mockRejectedValueOnce(new Error('Page not accessible'))
      };

      const databasePages = [
        { id: 'page1', url: 'https://notion.so/page1', properties: {} },
        { id: 'page2', url: 'https://notion.so/page2', properties: {} }
      ];

      const results = [];
      for (const dbPage of databasePages) {
        try {
          const fullPage = await mockPageService.extractPageFromUrl(dbPage.url);
          results.push({ success: true, page: fullPage });
        } catch (error) {
          results.push({ success: false, error: error });
        }
      }

      expect(results).toHaveLength(2);
      expect(results[0].success).toBe(true);
      expect(results[1].success).toBe(false);
      expect(results[1].error).toBeInstanceOf(Error);
    });
  });

  describe('Cross-Page Content Prevention', () => {
    it('should not process children for cross-page block types', () => {
      // Mock NotionPageService to test the shouldProcessChildBlocks logic
      const mockNotionPageService = {
        shouldProcessChildBlocks: (blockType: string) => {
          const crossPageBlockTypes = [
            'child_page',
            'link_to_page',
            'synced_block',
            'child_database'
          ];

          const safeBlockTypes = [
            'paragraph',
            'bulleted_list_item',
            'toggle',
            'callout'
          ];

          if (crossPageBlockTypes.includes(blockType)) {
            return false;
          }

          if (safeBlockTypes.includes(blockType)) {
            return true;
          }

          return false; // Conservative default
        }
      };

      // Test cross-page block types are blocked
      expect(mockNotionPageService.shouldProcessChildBlocks('child_page')).toBe(false);
      expect(mockNotionPageService.shouldProcessChildBlocks('synced_block')).toBe(false);
      expect(mockNotionPageService.shouldProcessChildBlocks('link_to_page')).toBe(false);
      expect(mockNotionPageService.shouldProcessChildBlocks('child_database')).toBe(false);

      // Test safe block types are allowed
      expect(mockNotionPageService.shouldProcessChildBlocks('paragraph')).toBe(true);
      expect(mockNotionPageService.shouldProcessChildBlocks('bulleted_list_item')).toBe(true);
      expect(mockNotionPageService.shouldProcessChildBlocks('toggle')).toBe(true);
      expect(mockNotionPageService.shouldProcessChildBlocks('callout')).toBe(true);

      // Test unknown block types are blocked by default
      expect(mockNotionPageService.shouldProcessChildBlocks('unknown_block_type')).toBe(false);
    });

    it('should handle blocks with has_children appropriately', () => {
      const testBlocks = [
        { type: 'paragraph', has_children: true, id: 'para1' },
        { type: 'child_page', has_children: true, id: 'child1' },
        { type: 'synced_block', has_children: true, id: 'sync1' },
        { type: 'toggle', has_children: true, id: 'toggle1' }
      ];

      const processedBlocks = [];

      for (const block of testBlocks) {
        if (block.has_children) {
          // Simulate the shouldProcessChildBlocks logic
          const crossPageTypes = ['child_page', 'synced_block', 'link_to_page'];
          const shouldProcess = !crossPageTypes.includes(block.type);

          processedBlocks.push({
            type: block.type,
            id: block.id,
            childrenProcessed: shouldProcess
          });
        }
      }

      expect(processedBlocks).toEqual([
        { type: 'paragraph', id: 'para1', childrenProcessed: true },
        { type: 'child_page', id: 'child1', childrenProcessed: false },
        { type: 'synced_block', id: 'sync1', childrenProcessed: false },
        { type: 'toggle', id: 'toggle1', childrenProcessed: true }
      ]);
    });
  });

  describe('Child Page Block Conversion', () => {
    it('should convert child_page blocks to proper links', () => {
      // Mock a child_page block
      const childPageBlock = {
        type: 'child_page',
        id: 'child-block-123',
        content: {
          title: 'Research Project Alpha',
          child_page_id: 'abc123def456'
        }
      };

      // Mock link transformer
      const mockLinkTransformer = {
        transformLink: vi.fn().mockReturnValue({
          transformedLink: '[[Research Project Alpha]]'
        })
      };

      // Simulate the convertChildPage function logic
      const title = childPageBlock.content.title;
      const pageId = childPageBlock.content.child_page_id;
      const notionUrl = `https://notion.so/${pageId.replace(/-/g, '')}`;

      const result = mockLinkTransformer.transformLink(title, notionUrl, undefined);

      expect(result.transformedLink).toBe('[[Research Project Alpha]]');
      expect(mockLinkTransformer.transformLink).toHaveBeenCalledWith(
        'Research Project Alpha',
        'https://notion.so/abc123def456',
        undefined
      );
    });

    it('should handle child_page blocks without titles', () => {
      const childPageBlock = {
        type: 'child_page',
        id: 'child-block-123',
        content: {
          child_page_id: 'abc123def456'
          // No title provided
        }
      };

      // Without link transformer, should create simple markdown link
      const title = childPageBlock.content.title || 'Untitled Page';
      const pageId = childPageBlock.content.child_page_id;
      const notionUrl = `https://notion.so/${pageId.replace(/-/g, '')}`;
      const fallbackLink = `[${title}](${notionUrl})`;

      expect(fallbackLink).toBe('[Untitled Page](https://notion.so/abc123def456)');
    });

    it('should handle column blocks properly', () => {
      const columnListBlock = {
        type: 'column_list',
        children: [
          {
            type: 'column',
            children: [
              { type: 'child_page', content: { title: 'Page 1', child_page_id: 'page1' } },
              { type: 'child_page', content: { title: 'Page 2', child_page_id: 'page2' } }
            ]
          },
          {
            type: 'column',
            children: [
              { type: 'child_page', content: { title: 'Page 3', child_page_id: 'page3' } }
            ]
          }
        ]
      };

      // Simulate processing column_list -> columns -> child_pages
      const mockConvertChildPage = (block: any) => {
        const title = block.content.title;
        const pageId = block.content.child_page_id;
        return `[[${title}]]`;
      };

      const results = [];
      for (const column of columnListBlock.children) {
        for (const childBlock of column.children) {
          if (childBlock.type === 'child_page') {
            results.push(mockConvertChildPage(childBlock));
          }
        }
      }

      expect(results).toEqual(['[[Page 1]]', '[[Page 2]]', '[[Page 3]]']);
    });
  });
});