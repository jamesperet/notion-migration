import { NotionPage } from '../types/notion';
import { PageMetadata, MarkdownConversionOptions } from '../types/markdown';

export function extractMetadata(
  page: NotionPage,
  options?: Partial<MarkdownConversionOptions>
): PageMetadata {
  const metadata: PageMetadata = {
    title: page.title,
    id: page.id,
    url: page.url,
    created: formatDate(page.created_time),
    updated: formatDate(page.last_edited_time),
  };

  if (options?.includeNotionUrl) {
    metadata.notion_url = page.url;
  }

  if (page.properties) {
    const extractedProps = extractNotionProperties(page.properties);
    Object.assign(metadata, extractedProps);
  }

  if (options?.customMetadata) {
    Object.assign(metadata, options.customMetadata);
  }

  return metadata;
}

function extractNotionProperties(properties: Record<string, any>): Record<string, any> {
  const extracted: Record<string, any> = {};

  for (const [key, property] of Object.entries(properties)) {
    if (!property || typeof property !== 'object') continue;

    const value = extractPropertyValue(property);
    if (value !== null && value !== undefined) {
      const cleanKey = key.toLowerCase().replace(/\s+/g, '_');
      extracted[cleanKey] = value;
    }
  }

  return extracted;
}

function extractPropertyValue(property: any): any {
  if (!property.type) return null;

  switch (property.type) {
    case 'title':
      return property.title?.map((t: any) => t.plain_text).join('') || null;

    case 'rich_text':
      return property.rich_text?.map((t: any) => t.plain_text).join('') || null;

    case 'select':
      return property.select?.name || null;

    case 'multi_select':
      return property.multi_select?.map((s: any) => s.name) || [];

    case 'date':
      if (property.date?.start) {
        return formatDate(property.date.start);
      }
      return null;

    case 'number':
      return property.number;

    case 'checkbox':
      return property.checkbox;

    case 'url':
      return property.url;

    case 'email':
      return property.email;

    case 'phone_number':
      return property.phone_number;

    case 'people':
      return property.people?.map((p: any) => p.name || p.id) || [];

    case 'relation':
      return property.relation?.map((r: any) => r.id) || [];

    case 'formula':
      return extractPropertyValue({ type: property.formula?.type, [property.formula?.type]: property.formula?.[property.formula?.type] });

    case 'rollup':
      return property.rollup?.array?.map((item: any) => extractPropertyValue(item)) || [];

    default:
      return null;
  }
}

function formatDate(dateString: string): string {
  try {
    return new Date(dateString).toISOString().split('T')[0];
  } catch {
    return dateString;
  }
}