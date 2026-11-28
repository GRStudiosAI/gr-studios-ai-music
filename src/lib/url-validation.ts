/**
 * Validates whether a given string is a valid SoundCloud URL.
 * Accepts http/https and soundcloud.com or on.soundcloud.com domains.
 */
export function isValidSoundCloudUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    // Allow soundcloud.com, *.soundcloud.com, or on.soundcloud.com
    return host === 'soundcloud.com' || host.endsWith('.soundcloud.com') || host === 'on.soundcloud.com';
  } catch {
    return false;
  }
}

/**
 * Detects whether a SoundCloud URL identifies an album/playlist release or a single track.
 * URLs containing '/sets/' are albums/playlists.
 * URLs with username and track slug are track releases.
 */
export function detectSoundCloudReleaseType(url?: string | null): 'album' | 'track' | 'unknown' {
  if (!isValidSoundCloudUrl(url)) return 'unknown';
  try {
    const parsed = new URL(url!.trim());
    const path = parsed.pathname.toLowerCase();
    if (path.includes('/sets/')) {
      return 'album';
    }
    const segments = path.split('/').filter(Boolean);
    if (segments.length >= 2) {
      return 'track';
    }
    return 'unknown';
  } catch {
    return 'unknown';
  }
}
