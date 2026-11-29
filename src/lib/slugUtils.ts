/**
 * Utility functions for generating and matching URL-safe slugs and identifiers.
 */

export function slugify(text: string, fallback: string = ''): string {
  if (!text) return fallback;
  const slug = text
    .toString()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w\-]+/g, '')
    .replace(/\-\-+/g, '-')
    .replace(/^-+/, '')
    .replace(/-+$/, '');
  return slug || fallback;
}

/** Create a readable detail URL that stays unique when titles are duplicated. */
export function slugifyWithId(text: string, id: string): string {
  const slug = slugify(text);
  return slug ? `${slug}-${id}` : id;
}

export function matchesSlugOrId(
  item: { id?: string; slug?: string; title?: string; songTitle?: string; name?: string },
  param: string
): boolean {
  if (!param || !item) return false;
  const normalizedParam = decodeURIComponent(param).trim().toLowerCase();
  
  if (item.id && item.id.toLowerCase() === normalizedParam) return true;
  if (item.slug && item.slug.toLowerCase() === normalizedParam) return true;

  const itemTitle = item.songTitle || item.title || item.name || '';
  if (itemTitle && slugify(itemTitle) === normalizedParam) return true;

  // Also match ID prefix or suffix if slug format is slug-id
  if (item.id && normalizedParam.endsWith(`-${item.id.toLowerCase()}`)) return true;

  return false;
}

