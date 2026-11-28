import { MusicRelease } from '../types/artist';

/**
 * Checks if a catalog item is a video or movie record.
 */
export function isVideoRecord(item: MusicRelease | null | undefined): boolean {
  if (!item) return false;
  if (item.mediaType === 'video') return true;
  if (item.mimeType && item.mimeType.startsWith('video')) return true;
  if (item.videoUrl && item.videoUrl.trim() !== '') return true;
  if (item.id && item.id.startsWith('video-')) return true;
  const audio = (item.audioUrl || '').toLowerCase();
  if (
    audio.endsWith('.mp4') ||
    audio.endsWith('.webm') ||
    audio.endsWith('.mov') ||
    audio.endsWith('.m4v') ||
    audio.includes('/video/')
  ) {
    return true;
  }
  return false;
}

/**
 * Checks if a catalog item represents a parent Album / EP / LP / Collection container.
 */
export function isAlbumContainerRecord(item: MusicRelease | null | undefined): boolean {
  if (!item) return false;
  if (isVideoRecord(item)) return false;

  // Individual tracks (even if part of an album release) are NEVER album container records
  if (item.isAlbumTrack) return false;
  if (item.id && (item.id.startsWith('track-') || item.id.startsWith('atrack-') || item.id.startsWith('single-') || item.id.startsWith('audio-'))) return false;

  // Parent Album Container Record Criteria
  if (item.id && (item.id.startsWith('album-') || item.id.startsWith('lp-') || item.id.startsWith('album-db-') || item.id.startsWith('ep-'))) return true;
  if (Array.isArray(item.tracks) && item.tracks.length > 0) return true;
  if (Boolean(item.soundcloudAlbumUrl)) return true;

  // Non-track releaseType === 'Album' / 'EP' with no direct audioUrl is a container
  if ((item.releaseType === 'Album' || item.releaseType === 'EP' || item.releaseType === 'Promotional') && !item.audioUrl) return true;

  return false;
}

/**
 * Checks if a catalog item is a genuine, standalone individual audio track.
 */
export function isStandaloneAudioTrack(item: MusicRelease | null | undefined): boolean {
  if (!item) return false;
  if (isVideoRecord(item)) return false;
  if (isAlbumContainerRecord(item)) return false;
  if (item.isAlbumTrack || Boolean(item.parentAlbumId)) return false;
  return true;
}

/**
 * Filters a raw catalog list to extract individual audio tracks ONLY.
 * Unrolls album sub-tracks if present, excluding album container records and video records.
 */
export function extractIndividualAudioTracks(catalog: MusicRelease[]): MusicRelease[] {
  if (!Array.isArray(catalog)) return [];

  const individualTracks: MusicRelease[] = [];
  const seenTrackKeys = new Set<string>();

  catalog.forEach((item) => {
    if (!item) return;

    // 1. Skip video/movie records entirely
    if (isVideoRecord(item)) {
      return;
    }

    const hasSubTracks = Array.isArray(item.tracks) && item.tracks.length > 0;
    const isContainer = isAlbumContainerRecord(item);

    if (hasSubTracks) {
      // Unroll tracks inside albums/EPs into individual track items
      item.tracks!.forEach((t: any, idx: number) => {
        if (!t) return;
        const subIsVideo = t.mediaType === 'video' || (t.videoUrl && t.videoUrl.trim() !== '');
        if (subIsVideo) return;

        const key = t.id || `${t.songTitle || t.title}-${t.album || item.songTitle || idx}`;
        if (!seenTrackKeys.has(key)) {
          seenTrackKeys.add(key);
          individualTracks.push({
            ...t,
            ownerUid: t.ownerUid || item.ownerUid,
            userId: t.userId || item.userId,
            id: t.id || `track-${item.id}-${t.trackNumber || idx + 1}`,
            songTitle: t.songTitle || t.title || 'Untitled Track',
            album: t.album || item.songTitle || item.album || 'Album Track',
            coverArtwork: t.coverArtwork || item.coverArtwork || '',
            releaseDate: t.releaseDate || item.releaseDate || new Date().toISOString().split('T')[0],
            mediaType: 'audio',
            isAlbumTrack: true,
            parentAlbumId: item.id,
            published: item.published !== false,
          });
        }
      });
    } else if (!isContainer) {
      // Standalone audio track (single/drop/experimental)
      const key = item.id || item.songTitle;
      if (!seenTrackKeys.has(key)) {
        seenTrackKeys.add(key);
        individualTracks.push({
          ...item,
          mediaType: 'audio',
        });
      }
    }
  });

  return individualTracks;
}

/**
 * Filters a catalog list to return parent Album / EP containers ONLY (excluding videos and standalone singles).
 */
export function extractAlbumContainers(catalog: MusicRelease[]): MusicRelease[] {
  if (!Array.isArray(catalog)) return [];
  return catalog.filter(item => !isVideoRecord(item) && isAlbumContainerRecord(item));
}

/**
 * Filters a catalog list to return MP4 video/movie releases ONLY.
 */
export function extractVideoReleases(catalog: MusicRelease[]): MusicRelease[] {
  if (!Array.isArray(catalog)) return [];
  return catalog.filter(item => isVideoRecord(item));
}
