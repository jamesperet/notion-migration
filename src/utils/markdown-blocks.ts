import { NotionBlock, NotionImage, NotionFile } from '../types/notion';
import { LinkTransformer } from '../services/link-transformer';

export function convertBlocksToMarkdown(blocks: NotionBlock[], indentLevel = 0, images: NotionImage[] = [], files: NotionFile[] = [], linkTransformer?: LinkTransformer, currentFilePath?: string): string {
  return blocks
    .map(block => convertSingleBlock(block, indentLevel, images, files, linkTransformer, currentFilePath))
    .filter(content => content.trim().length > 0)
    .join('\n\n');
}

function convertSingleBlock(block: NotionBlock, indentLevel = 0, images: NotionImage[] = [], files: NotionFile[] = [], linkTransformer?: LinkTransformer, currentFilePath?: string): string {
  const indent = '  '.repeat(indentLevel);
  let content = '';

  switch (block.type) {
    case 'paragraph':
      content = convertParagraph(block, linkTransformer, currentFilePath);
      break;

    case 'heading_1':
      content = convertHeading(block, 1, linkTransformer, currentFilePath);
      break;

    case 'heading_2':
      content = convertHeading(block, 2, linkTransformer, currentFilePath);
      break;

    case 'heading_3':
      content = convertHeading(block, 3, linkTransformer, currentFilePath);
      break;

    case 'bulleted_list_item':
      content = convertBulletedListItem(block, indentLevel, linkTransformer, currentFilePath);
      break;

    case 'numbered_list_item':
      content = convertNumberedListItem(block, indentLevel, linkTransformer, currentFilePath);
      break;

    case 'to_do':
      content = convertTodoItem(block, indentLevel, linkTransformer, currentFilePath);
      break;

    case 'code':
      content = convertCodeBlock(block, linkTransformer, currentFilePath);
      break;

    case 'quote':
      content = convertQuote(block, linkTransformer, currentFilePath);
      break;

    case 'callout':
      content = convertCallout(block, linkTransformer, currentFilePath);
      break;

    case 'divider':
      content = '---';
      break;

    case 'image':
      content = convertImage(block, images, linkTransformer, currentFilePath);
      break;

    case 'embed':
    case 'video':
    case 'file':
      content = convertEmbed(block, files, linkTransformer, currentFilePath);
      break;

    case 'bookmark':
      content = convertBookmark(block, linkTransformer, currentFilePath);
      break;

    case 'child_page':
      content = convertChildPage(block, linkTransformer, currentFilePath);
      break;

    case 'column_list':
      content = convertColumnList(block, indentLevel, images, files, linkTransformer, currentFilePath);
      break;

    case 'column':
      content = convertColumn(block, indentLevel, images, files, linkTransformer, currentFilePath);
      break;

    case 'table':
      content = convertTable(block);
      break;

    default:
      content = convertUnsupported(block);
      break;
  }

  if (block.children && block.children.length > 0) {
    const childrenContent = convertBlocksToMarkdown(block.children, indentLevel + 1, images, files, linkTransformer, currentFilePath);
    if (childrenContent.trim()) {
      content += '\n\n' + childrenContent;
    }
  }

  return content;
}

function convertParagraph(block: NotionBlock, linkTransformer?: LinkTransformer, currentFilePath?: string): string {
  return convertRichText(block.content?.rich_text || [], linkTransformer, currentFilePath);
}

function convertHeading(block: NotionBlock, level: number, linkTransformer?: LinkTransformer, currentFilePath?: string): string {
  const prefix = '#'.repeat(level);
  const text = convertRichText(block.content?.rich_text || [], linkTransformer, currentFilePath);
  return `${prefix} ${text}`;
}

function convertBulletedListItem(block: NotionBlock, indentLevel: number, linkTransformer?: LinkTransformer, currentFilePath?: string): string {
  const indent = '  '.repeat(indentLevel);
  const text = convertRichText(block.content?.rich_text || [], linkTransformer, currentFilePath);
  return `${indent}- ${text}`;
}

function convertNumberedListItem(block: NotionBlock, indentLevel: number, linkTransformer?: LinkTransformer, currentFilePath?: string): string {
  const indent = '  '.repeat(indentLevel);
  const text = convertRichText(block.content?.rich_text || [], linkTransformer, currentFilePath);
  return `${indent}1. ${text}`;
}

function convertTodoItem(block: NotionBlock, indentLevel: number, linkTransformer?: LinkTransformer, currentFilePath?: string): string {
  const indent = '  '.repeat(indentLevel);
  const checked = block.content?.checked ? 'x' : ' ';
  const text = convertRichText(block.content?.rich_text || [], linkTransformer, currentFilePath);
  return `${indent}- [${checked}] ${text}`;
}

function convertCodeBlock(block: NotionBlock, linkTransformer?: LinkTransformer, currentFilePath?: string): string {
  const language = block.content?.language || '';
  const code = convertRichText(block.content?.rich_text || [], linkTransformer, currentFilePath);
  return `\`\`\`${language}\n${code}\n\`\`\``;
}

function convertQuote(block: NotionBlock, linkTransformer?: LinkTransformer, currentFilePath?: string): string {
  const text = convertRichText(block.content?.rich_text || [], linkTransformer, currentFilePath);
  return `> ${text}`;
}

function convertCallout(block: NotionBlock, linkTransformer?: LinkTransformer, currentFilePath?: string): string {
  const icon = block.content?.icon?.emoji || '💡';
  const text = convertRichText(block.content?.rich_text || [], linkTransformer, currentFilePath);
  return `> ${icon} ${text}`;
}

function convertImage(block: NotionBlock, images: NotionImage[] = [], linkTransformer?: LinkTransformer, currentFilePath?: string): string {
  const imageData = block.content;
  let url = '';
  let caption = '';

  if (imageData?.external?.url) {
    url = imageData.external.url;
  } else if (imageData?.file?.url) {
    url = imageData.file.url;
  }

  if (imageData?.caption) {
    caption = convertRichText(imageData.caption, linkTransformer, currentFilePath);
  }

  // Find local path for this image
  const image = images.find(img => img.original_url === url);
  const displayUrl = image?.local_path || url;

  return `![${caption}](${displayUrl})`;
}

function convertEmbed(block: NotionBlock, files: NotionFile[] = [], linkTransformer?: LinkTransformer, currentFilePath?: string): string {
  let url = block.content?.url || block.content?.external?.url || '';

  if (block.content?.file?.url) {
    url = block.content.file.url;
  }

  // Find local path for this file
  const file = files.find(f => f.original_url === url);
  const displayUrl = file?.local_path || url;

  // Get caption if available
  let caption = '';
  if (block.content?.caption) {
    caption = convertRichText(block.content.caption, linkTransformer, currentFilePath);
  }

  // Use filename if no caption and we have a local file
  if (!caption && file) {
    caption = file.filename;
  }

  // Fallback caption
  if (!caption) {
    if (block.type === 'file') {
      caption = 'File';
    } else {
      caption = 'Embedded Content';
    }
  }

  return `[${caption}](${displayUrl})`;
}

function convertBookmark(block: NotionBlock, linkTransformer?: LinkTransformer, currentFilePath?: string): string {
  const url = block.content?.url || '';

  // Try to get title from bookmark data
  let title = '';
  let caption = '';

  // Look for the main title
  if (block.content?.title && block.content.title.length > 0) {
    title = convertRichText(block.content.title, linkTransformer, currentFilePath);
  }

  // Get the caption (user-entered description)
  if (block.content?.caption && block.content.caption.length > 0) {
    caption = convertRichText(block.content.caption, linkTransformer, currentFilePath);
  }

  // If no title found but have caption, use caption as both title and description
  if (!title && caption) {
    // For bookmarks without extracted titles, we'll use the URL domain as the title
    try {
      const domain = new URL(url).hostname.replace('www.', '');
      title = domain.charAt(0).toUpperCase() + domain.slice(1);
    } catch {
      title = caption;
    }
  }

  // Fallback to URL if nothing else
  if (!title) {
    title = url;
  }

  // Create the output: link + optional caption paragraph
  let result = `[${title}](${url})`;

  if (caption && caption !== title) {
    result += `\n\n${caption}`;
  }

  return result;
}

function convertTable(block: NotionBlock): string {
  return '| Table content not yet supported |\n|---|';
}

function convertChildPage(block: NotionBlock, linkTransformer?: LinkTransformer, currentFilePath?: string): string {
  const title = block.content?.title || 'Untitled Page';

  // Child pages should have a child_page_id that we can construct a URL from
  const pageId = block.content?.child_page_id || block.id;

  // Construct a Notion URL for the child page
  const notionUrl = `https://notion.so/${pageId.replace(/-/g, '')}`;

  if (linkTransformer) {
    const result = linkTransformer.transformLink(title, notionUrl, currentFilePath);
    return result.transformedLink;
  }

  // Fallback to simple markdown link
  return `[${title}](${notionUrl})`;
}

function convertColumnList(block: NotionBlock, indentLevel: number, images: NotionImage[] = [], files: NotionFile[] = [], linkTransformer?: LinkTransformer, currentFilePath?: string): string {
  // Column lists contain columns - process the children but don't add extra formatting
  if (block.children && block.children.length > 0) {
    return convertBlocksToMarkdown(block.children, indentLevel, images, files, linkTransformer, currentFilePath);
  }
  return '';
}

function convertColumn(block: NotionBlock, indentLevel: number, images: NotionImage[] = [], files: NotionFile[] = [], linkTransformer?: LinkTransformer, currentFilePath?: string): string {
  // Columns contain regular content - process the children
  if (block.children && block.children.length > 0) {
    const content = convertBlocksToMarkdown(block.children, indentLevel, images, files, linkTransformer, currentFilePath);
    // Add some visual separation between columns if desired
    return content + '\n';
  }
  return '';
}

function convertUnsupported(block: NotionBlock): string {
  return `<!-- Unsupported block type: ${block.type} -->`;
}

function convertRichText(richTextArray: any[], linkTransformer?: LinkTransformer, currentFilePath?: string): string {
  if (!Array.isArray(richTextArray)) return '';

  return richTextArray
    .map(item => {
      if (!item || !item.plain_text) return '';

      let text = item.plain_text;

      if (item.annotations?.bold) {
        text = `**${text}**`;
      }
      if (item.annotations?.italic) {
        text = `*${text}*`;
      }
      if (item.annotations?.strikethrough) {
        text = `~~${text}~~`;
      }
      if (item.annotations?.code) {
        text = `\`${text}\``;
      }
      if (item.href) {
        if (linkTransformer) {
          const result = linkTransformer.transformLink(text, item.href, currentFilePath);
          text = result.transformedLink;
        } else {
          text = `[${text}](${item.href})`;
        }
      }

      return text;
    })
    .join('');
}