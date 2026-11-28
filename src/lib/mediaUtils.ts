/**
 * Universal Media Resolver & Diagnostic Utilities for GR Studios AI
 */

export type MediaContext = 'album' | 'track' | 'video' | 'account' | 'store';

/**
 * Authoritative Cloudflare R2 Base URLs
 */
export const ALBUMS_BASE_URL = 'https://albums.grstudios.shop';
export const MUSIC_BASE_URL = 'https://music.grstudios.shop';
export const MOVIES_BASE_URL = 'https://movies.grstudios.shop';
export const ACCOUNT_IMAGES_BASE_URL = 'https://account-images.grstudios.shop';
export const SHOP_ASSETS_BASE_URL = 'https://shop-assets.grstudios.shop';

/**
 * Safely resolves media URLs from catalog records, R2 storage keys, or external endpoints.
 * Enforces the authoritative R2 bucket routing:
 * - Album audio & album artwork -> albums (https://albums.grstudios.shop)
 * - Individual song audio & covers -> music (https://music.grstudios.shop)
 * - Videos & playback -> movies (https://movies.grstudios.shop)
 * - Account images & avatars -> grstudios-user-accounts (http://account-images.grstudios.shop)
 * - Store assets -> grstudios-shop-assets (http://shop-assets.grstudios.shop)
 */
export function resolveMediaUrl(
  url: string | undefined | null,
  type?: 'audio' | 'video' | 'image',
  context?: MediaContext
): string | null {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  console.log(`[MediaResolver] Resolving: "${trimmed}" (Type: ${type}, Context: ${context})`);
  if (!trimmed) return null;

  const AUDIO_EXTENSIONS = [
    '.mp3', '.aac', '.m4a', '.mp4', '.ogg', '.opus', '.weba', '.webm', 
    '.wma', '.ra', '.ram', '.amr', '.ac3', '.eac3', '.wav', '.flac', 
    '.aif', '.aiff', '.caf', '.ape', '.wv', '.tta', '.ofr', '.ofs', 
    '.shn', '.dsf', '.dff', '.au', '.snd', '.mid', '.midi'
  ];
  const VIDEO_EXTENSIONS = [
    '.mp4', '.webm', '.mov', '.m4v', '.avi', '.mkv', '.mpeg', '.mpg', 
    '.ts', '.mts', '.m2ts', '.3gp', '.3g2', '.wmv', '.asf', '.flv', 
    '.ogv', '.vob', '.mxf', '.dv', '.f4v'
  ];
  const IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.svg', '.avif'];

  const lowerUrl = trimmed.toLowerCase();
  const isAudio = type === 'audio' || (type !== 'video' && type !== 'image' && AUDIO_EXTENSIONS.some(ext => lowerUrl.endsWith(ext)));
  const isVideo = type === 'video' || (type !== 'audio' && type !== 'image' && VIDEO_EXTENSIONS.some(ext => lowerUrl.endsWith(ext)));
  const isImage = type === 'image' || (type !== 'audio' && type !== 'video' && IMAGE_EXTENSIONS.some(ext => lowerUrl.endsWith(ext)));

  const wrapMedia = (targetUrl: string): string => {
    if ((isAudio || isVideo) && (targetUrl.startsWith('http://') || targetUrl.startsWith('https://')) && !targetUrl.includes('/api/media-proxy')) {
      return `/api/media-proxy?url=${encodeURIComponent(targetUrl)}`;
    }
    return targetUrl;
  };

  // 1. Preserve active authoritative domain URLs directly
  const parsedUrl = new URL(trimmed, 'https://legal.grstudios.shop');
  const authoritativeDomains = [
    new URL(ALBUMS_BASE_URL).hostname,
    new URL(MUSIC_BASE_URL).hostname,
    new URL(MOVIES_BASE_URL).hostname,
    new URL(ACCOUNT_IMAGES_BASE_URL).hostname,
    new URL(SHOP_ASSETS_BASE_URL).hostname
  ];
  
  if (authoritativeDomains.includes(parsedUrl.hostname)) {
    return wrapMedia(trimmed.replace(/^http:\/\//i, 'https://'));
  }

  // 2. Blob & Data URIs
  if (trimmed.startsWith('blob:') || trimmed.startsWith('data:')) {
    return trimmed;
  }

  // 3. Legacy assets.grstudios.shop mapping redirect
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    if (trimmed.includes('assets.grstudios.shop')) {
      const cleanPath = trimmed.replace(/^https?:\/\/assets\.grstudios\.shop\//, '');
      const isAlbumCtx = (context as string) === 'album';
      const isVideoCtx = context === 'video';
      const isAccountCtx = (context as string) === 'account';

      let resolvedLegacy = '';
      if (isVideo || isVideoCtx || cleanPath.startsWith('movies/')) {
        resolvedLegacy = `${MOVIES_BASE_URL}/${cleanPath}`;
      } else if (isAlbumCtx || cleanPath.startsWith('albums/') || cleanPath.startsWith('album/')) {
        resolvedLegacy = `${ALBUMS_BASE_URL}/${cleanPath}`;
      } else if (isAccountCtx || cleanPath.startsWith('avatars/') || cleanPath.startsWith('accounts/')) {
        resolvedLegacy = `${ACCOUNT_IMAGES_BASE_URL}/${cleanPath}`;
      } else if (isImage && isAlbumCtx) {
        resolvedLegacy = `${ALBUMS_BASE_URL}/${cleanPath}`;
      } else if (isImage && isAccountCtx) {
        resolvedLegacy = `${ACCOUNT_IMAGES_BASE_URL}/${cleanPath}`;
      } else {
        resolvedLegacy = `${MUSIC_BASE_URL}/${cleanPath}`;
      }
      return wrapMedia(resolvedLegacy);
    }
    return wrapMedia(trimmed);
  }

  // 4. Relative app assets
  if (trimmed.startsWith('/') || trimmed.startsWith('assets/') || trimmed.startsWith('public/')) {
    return trimmed.startsWith('/') ? trimmed : '/' + trimmed;
  }

  // 5. Bare Cloudflare R2 storage object keys
  const cleanPath = trimmed.replace(/^\/+/, '');
  const isAlbumCtx = (context as string) === 'album';
  const isVideoCtx = context === 'video';
  const isAccountCtx = (context as string) === 'account';

  let resultUrl = '';
  if (isVideo || isVideoCtx || cleanPath.startsWith('movies/')) {
    resultUrl = `${MOVIES_BASE_URL}/${cleanPath}`;
  } else if (isAlbumCtx || cleanPath.startsWith('albums/') || cleanPath.startsWith('album/')) {
    const safePath = cleanPath.replace(/^(albums|album)\//, '');
    resultUrl = `${ALBUMS_BASE_URL}/${safePath}`;
  } else if (isAccountCtx || cleanPath.startsWith('avatars/')) {
    resultUrl = `${ACCOUNT_IMAGES_BASE_URL}/${cleanPath}`;
  } else if (isImage) {
    if (isAlbumCtx) {
        const safePath = cleanPath.replace(/^(albums|album)\//, '');
        return `${ALBUMS_BASE_URL}/${safePath}`;
    }
    if (isAccountCtx) return `${ACCOUNT_IMAGES_BASE_URL}/${cleanPath}`;
    return `${MUSIC_BASE_URL}/${cleanPath}`;
  } else if (isAlbumCtx) {
    const safePath = cleanPath.replace(/^(albums|album)\//, '');
    resultUrl = `${ALBUMS_BASE_URL}/${safePath}`;
  } else {
    resultUrl = `${MUSIC_BASE_URL}/${cleanPath}`;
  }

  return wrapMedia(resultUrl);
}

/**
 * Sanitizes URLs for safe diagnostic logging (strips signatures, tokens, credentials)
 */
export function sanitizeMediaUrlForLogging(url: string | undefined | null): string {
  if (!url) return '[No URL Provided]';
  try {
    const parsed = new URL(url, typeof window !== 'undefined' ? window.location.origin : 'https://legal.grstudios.shop');
    const sensitiveKeys = ['token', 'signature', 'sig', 'X-Amz-Signature', 'apiKey', 'access_token', 'auth'];
    sensitiveKeys.forEach((key) => parsed.searchParams.delete(key));
    return parsed.toString();
  } catch {
    return url.split('?')[0];
  }
}

/**
 * Extracts normalized file format extension (wav, mp3, mp4, flac, etc.)
 */
export function extractMediaFormat(url: string | undefined | null, mimeType?: string): string {
  if (mimeType) {
    const parts = mimeType.split('/');
    if (parts.length > 1) return parts[1].toLowerCase().replace('x-', '');
  }
  if (!url) return 'unknown';
  const cleanUrl = url.split('?')[0].split('#')[0].trim().toLowerCase();
  const extMatch = cleanUrl.match(/\.([a-z0-9]+)$/i);
  return extMatch ? extMatch[1] : 'unknown';
}

/**
 * Structured diagnostic logger for universal media playback
 */
export interface MediaDiagnosticReport {
  trackId: string;
  songTitle: string;
  activeMediaType: 'audio' | 'video';
  format: string;
  resolvedUrlSanitized: string;
  readyState: number;
  networkState: number;
  currentSrcSanitized: string;
  errorCode: number | null;
  errorMessage: string | null;
  hasValidSource: boolean;
}

export function logMediaDiagnostic(
  tag: string,
  report: MediaDiagnosticReport
) {
  const readyStateLabels: Record<number, string> = {
    0: 'HAVE_NOTHING',
    1: 'HAVE_METADATA',
    2: 'HAVE_CURRENT_DATA',
    3: 'HAVE_FUTURE_DATA',
    4: 'HAVE_ENOUGH_DATA',
  };

  const networkStateLabels: Record<number, string> = {
    0: 'NETWORK_EMPTY',
    1: 'NETWORK_IDLE',
    2: 'NETWORK_LOADING',
    3: 'NETWORK_NO_SOURCE',
  };

  const errorLabels: Record<number, string> = {
    1: 'MEDIA_ERR_ABORTED',
    2: 'MEDIA_ERR_NETWORK',
    3: 'MEDIA_ERR_DECODE',
    4: 'MEDIA_ERR_SRC_NOT_SUPPORTED',
  };

  console.info(
    `[GR Studios AI Media Diagnostic - ${tag}]`,
    `Track: "${report.songTitle}" (${report.trackId}) | Format: ${report.format.toUpperCase()} | Type: ${report.activeMediaType}\n`,
    `Resolved URL: ${report.resolvedUrlSanitized}\n`,
    `Current Src: ${report.currentSrcSanitized}\n`,
    `Ready State: ${report.readyState} (${readyStateLabels[report.readyState] || 'UNKNOWN'})\n`,
    `Network State: ${report.networkState} (${networkStateLabels[report.networkState] || 'UNKNOWN'})\n`,
    `Has Valid Source: ${report.hasValidSource}\n`,
    report.errorCode
      ? `Error [${report.errorCode}]: ${errorLabels[report.errorCode] || 'UNKNOWN_ERROR'} - ${report.errorMessage || 'No detailed message'}`
      : 'Error Status: Clean (No DOM Exception)'
  );
}
