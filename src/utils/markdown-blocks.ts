import { NotionBlock, NotionImage, NotionFile } from '../types/notion';

export function convertBlocksToMarkdown(blocks: NotionBlock[], indentLevel = 0, images: NotionImage[] = [], files: NotionFile[] = []): string {
  return blocks
    .map(block => convertSingleBlock(block, indentLevel, images, files))
    .filter(content => content.trim().length > 0)
    .join('\n\n');
}

function convertSingleBlock(block: NotionBlock, indentLevel = 0, images: NotionImage[] = [], files: NotionFile[] = []): string {
  const indent = '  '.repeat(indentLevel);
  let content = '';

  switch (block.type) {
    case 'paragraph':
      content = convertParagraph(block);
      break;

    case 'heading_1':
      content = convertHeading(block, 1);
      break;

    case 'heading_2':
      content = convertHeading(block, 2);
      break;

    case 'heading_3':
      content = convertHeading(block, 3);
      break;

    case 'bulleted_list_item':
      content = convertBulletedListItem(block, indentLevel);
      break;

    case 'numbered_list_item':
      content = convertNumberedListItem(block, indentLevel);
      break;

    case 'to_do':
      content = convertTodoItem(block, indentLevel);
      break;

    case 'code':
      content = convertCodeBlock(block);
      break;

    case 'quote':
      content = convertQuote(block);
      break;

    case 'callout':
      content = convertCallout(block);
      break;

    case 'divider':
      content = '---';
      break;

    case 'image':
      content = convertImage(block, images);
      break;

    case 'embed':
    case 'video':
    case 'file':
      content = convertEmbed(block, files);
      break;

    case 'bookmark':
      content = convertBookmark(block);
      break;

    case 'table':
      content = convertTable(block);
      break;

    default:
      content = convertUnsupported(block);
      break;
  }

  if (block.children && block.children.length > 0) {
    const childrenContent = convertBlocksToMarkdown(block.children, indentLevel + 1, images, files);
    if (childrenContent.trim()) {
      content += '\n\n' + childrenContent;
    }
  }

  return content;
}

function convertParagraph(block: NotionBlock): string {
  return convertRichText(block.content?.rich_text || []);
}

function convertHeading(block: NotionBlock, level: number): string {
  const prefix = '#'.repeat(level);
  const text = convertRichText(block.content?.rich_text || []);
  return `${prefix} ${text}`;
}

function convertBulletedListItem(block: NotionBlock, indentLevel: number): string {
  const indent = '  '.repeat(indentLevel);
  const text = convertRichText(block.content?.rich_text || []);
  return `${indent}- ${text}`;
}

function convertNumberedListItem(block: NotionBlock, indentLevel: number): string {
  const indent = '  '.repeat(indentLevel);
  const text = convertRichText(block.content?.rich_text || []);
  return `${indent}1. ${text}`;
}

function convertTodoItem(block: NotionBlock, indentLevel: number): string {
  const indent = '  '.repeat(indentLevel);
  const checked = block.content?.checked ? 'x' : ' ';
  const text = convertRichText(block.content?.rich_text || []);
  return `${indent}- [${checked}] ${text}`;
}

function convertCodeBlock(block: NotionBlock): string {
  const language = block.content?.language || '';
  const code = convertRichText(block.content?.rich_text || []);
  return `\`\`\`${language}\n${code}\n\`\`\``;
}

function convertQuote(block: NotionBlock): string {
  const text = convertRichText(block.content?.rich_text || []);
  return `> ${text}`;
}

function convertCallout(block: NotionBlock): string {
  const icon = block.content?.icon?.emoji || '💡';
  const text = convertRichText(block.content?.rich_text || []);
  return `> ${icon} ${text}`;
}

function convertImage(block: NotionBlock, images: NotionImage[] = []): string {
  const imageData = block.content;
  let url = '';
  let caption = '';

  if (imageData?.external?.url) {
    url = imageData.external.url;
  } else if (imageData?.file?.url) {
    url = imageData.file.url;
  }

  if (imageData?.caption) {
    caption = convertRichText(imageData.caption);
  }

  // Find local path for this image
  const image = images.find(img => img.original_url === url);
  const displayUrl = image?.local_path || url;

  return `![${caption}](${displayUrl})`;
}

function convertEmbed(block: NotionBlock, files: NotionFile[] = []): string {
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
    caption = convertRichText(block.content.caption);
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

function convertBookmark(block: NotionBlock): string {
  const url = block.content?.url || '';

  // Try to get title from bookmark data
  let title = '';
  let caption = '';

  // Look for the main title
  if (block.content?.title && block.content.title.length > 0) {
    title = convertRichText(block.content.title);
  }

  // Get the caption (user-entered description)
  if (block.content?.caption && block.content.caption.length > 0) {
    caption = convertRichText(block.content.caption);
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

function convertUnsupported(block: NotionBlock): string {
  return `<!-- Unsupported block type: ${block.type} -->`;
}

function convertRichText(richTextArray: any[]): string {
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
        text = `[${text}](${item.href})`;
      }

      return text;
    })
    .join('');
}