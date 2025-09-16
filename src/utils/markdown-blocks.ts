import { NotionBlock, NotionImage } from '../types/notion';

export function convertBlocksToMarkdown(blocks: NotionBlock[], indentLevel = 0, images: NotionImage[] = []): string {
  return blocks
    .map(block => convertSingleBlock(block, indentLevel, images))
    .filter(content => content.trim().length > 0)
    .join('\n\n');
}

function convertSingleBlock(block: NotionBlock, indentLevel = 0, images: NotionImage[] = []): string {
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
      content = convertEmbed(block);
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
    const childrenContent = convertBlocksToMarkdown(block.children, indentLevel + 1, images);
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

function convertEmbed(block: NotionBlock): string {
  const url = block.content?.url || block.content?.external?.url || '';
  return `[Embedded Content](${url})`;
}

function convertBookmark(block: NotionBlock): string {
  const url = block.content?.url || '';
  const caption = block.content?.caption ? convertRichText(block.content.caption) : url;
  return `[${caption}](${url})`;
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