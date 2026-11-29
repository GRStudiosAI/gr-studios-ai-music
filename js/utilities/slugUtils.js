export function slugify(text, fallback = '') {
    if (!text) return fallback;
    const slug = text.toString().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/\s+/g, '-').replace(/[^\w\-]+/g, '').replace(/\-\-+/g, '-').replace(/^-+/, '').replace(/-+$/, '');
    return slug || fallback;
}
export function slugifyWithId(text, id) {
    const slug = slugify(text);
    return slug ? `${slug}-${id}` : id;
}
export function matchesSlugOrId(item, param) {
    if (!param || !item) return false;
    const normalizedParam = decodeURIComponent(param).trim().toLowerCase();
    if (item.id && item.id.toLowerCase() === normalizedParam) return true;
    if (item.slug && item.slug.toLowerCase() === normalizedParam) return true;
    const itemTitle = item.songTitle || item.title || item.name || '';
    if (itemTitle && slugify(itemTitle) === normalizedParam) return true;
    if (item.id && normalizedParam.endsWith(`-${item.id.toLowerCase()}`)) return true;
    return false;
}
