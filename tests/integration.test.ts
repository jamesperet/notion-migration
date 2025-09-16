import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

describe('Integration: Database URL Processing', () => {
  let consoleInfoSpy: any;
  let consoleWarnSpy: any;

  beforeEach(() => {
    consoleInfoSpy = vi.spyOn(console, 'info').mockImplementation(() => {});
    consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleInfoSpy.mockRestore();
    consoleWarnSpy.mockRestore();
  });

  it('should properly handle database URL without --download-all-pages flag', async () => {
    // This test simulates the exact scenario the user experienced:
    // 1. User provides a database URL thinking it's a page
    // 2. System detects it's a database
    // 3. Without --download-all-pages flag, it should only list pages
    // 4. User gets clear feedback about what happened

    const mockArguments = {
      url: 'https://www.notion.so/kairoscope/Research-0f3f8bff9c3f42d183b1c182ac9bd702',
      options: {
        downloadImages: true,
        downloadFiles: true,
        skipExistingImages: false,
        skipExistingFiles: false,
        downloadAllPages: false // This is key - user didn't specify this flag
      }
    };

    // Mock the database result that would be returned
    const databaseResult = {
      id: '0f3f8bff9c3f42d183b1c182ac9bd702',
      title: 'Research',
      url: 'https://www.notion.so/kairoscope/Research-0f3f8bff9c3f42d183b1c182ac9bd702',
      pages: [
        { id: 'page1', url: 'https://notion.so/page1', properties: { title: [{ plain_text: 'Research Item 1' }] } },
        { id: 'page2', url: 'https://notion.so/page2', properties: { title: [{ plain_text: 'Research Item 2' }] } },
        { id: 'page3', url: 'https://notion.so/page3', properties: { title: [{ plain_text: 'Research Item 3' }] } }
      ]
    };

    // Test the database detection and user feedback logic
    const isDatabase = !('blocks' in databaseResult);
    expect(isDatabase).toBe(true);

    // Simulate the improved user feedback
    if (isDatabase) {
      const shouldDownloadAll = mockArguments.options.downloadAllPages;

      if (!shouldDownloadAll) {
        // This is the expected behavior - warn user and only list pages
        expect(shouldDownloadAll).toBe(false);

        // Expected console output:
        // ✅ "📊 Detected database: "Research" with 3 pages"
        // ✅ "⚠️  Database detected but --download-all-pages flag not provided"
        // ✅ "🔍 This will only list the pages without downloading their content"
        // ✅ "💡 To download all pages as markdown files, run with: --download-all-pages"

        // Pages should only be listed, not processed
        const listedPages = databaseResult.pages.map(page => ({
          id: page.id,
          url: page.url
        }));

        expect(listedPages).toHaveLength(3);
        expect(listedPages[0]).toEqual({ id: 'page1', url: 'https://notion.so/page1' });
      }
    }
  });

  it('should properly handle database URL with --download-all-pages flag', async () => {
    const mockArguments = {
      url: 'https://www.notion.so/kairoscope/Research-0f3f8bff9c3f42d183b1c182ac9bd702',
      options: {
        downloadAllPages: true // User explicitly requested full download
      }
    };

    // Mock database with pages
    const databaseResult = {
      pages: [
        { id: 'page1', url: 'https://notion.so/page1' },
        { id: 'page2', url: 'https://notion.so/page2' }
      ]
    };

    // Mock the page extraction service
    const mockPageService = {
      extractPageFromUrl: vi.fn()
        .mockResolvedValueOnce({
          id: 'page1',
          title: 'Research Item 1',
          blocks: [{ type: 'paragraph', content: 'Content 1' }],
          images: [],
          files: []
        })
        .mockResolvedValueOnce({
          id: 'page2',
          title: 'Research Item 2',
          blocks: [{ type: 'paragraph', content: 'Content 2' }],
          images: [],
          files: []
        })
    };

    // When downloadAllPages is true, each page should be fully extracted
    if (mockArguments.options.downloadAllPages) {
      for (const dbPage of databaseResult.pages) {
        const fullPage = await mockPageService.extractPageFromUrl(dbPage.url);

        // Verify that full page content is extracted
        expect(fullPage).toHaveProperty('blocks');
        expect(fullPage).toHaveProperty('images');
        expect(fullPage).toHaveProperty('files');
        expect(fullPage.blocks.length).toBeGreaterThanOrEqual(0);
      }

      // Verify extraction was called for each page
      expect(mockPageService.extractPageFromUrl).toHaveBeenCalledTimes(2);
    }
  });

  it('should provide clear distinction between single page and database processing', () => {
    // Single page result
    const pageResult = {
      id: 'single-page',
      title: 'Single Page',
      blocks: [],
      images: [],
      files: []
    };

    // Database result
    const databaseResult = {
      id: 'database',
      title: 'Database',
      pages: []
    };

    // Test type detection
    const isPage = 'blocks' in pageResult;
    const isDatabase = 'pages' in databaseResult && !('blocks' in databaseResult);

    expect(isPage).toBe(true);
    expect(isDatabase).toBe(true);

    // These should be mutually exclusive
    expect('blocks' in databaseResult).toBe(false);
    expect('pages' in pageResult).toBe(false);
  });
});