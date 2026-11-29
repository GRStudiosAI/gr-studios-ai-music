export function isVideoRecord(item) {
    if (!item) return false;
    if (item.mediaType === 'video') return true;
    if (item.mimeType && item.mimeType.startsWith('video')) return true;
    if (item.videoUrl && item.videoUrl.trim() !== '') return true;
    if (item.id && item.id.startsWith('video-')) return true;
    const audio = (item.audioUrl || '').toLowerCase();
    if (audio.endsWith('.mp4') || audio.endsWith('.webm') || audio.endsWith('.mov') || audio.endsWith('.m4v') || audio.includes('/video/')) {
        return true;
    }
    return false;
}
export function isAlbumContainerRecord(item) {
    if (!item) return false;
    if (isVideoRecord(item)) return false;
    if (item.isAlbumTrack) return false;
    if (item.id && (item.id.startsWith('track-') || item.id.startsWith('atrack-') || item.id.startsWith('single-') || item.id.startsWith('audio-'))) return false;
    if (item.id && (item.id.startsWith('album-') || item.id.startsWith('lp-') || item.id.startsWith('album-db-') || item.id.startsWith('ep-'))) return true;
    if (Array.isArray(item.tracks) && item.tracks.length > 0) return true;
    if (Boolean(item.soundcloudAlbumUrl)) return true;
    if ((item.releaseType === 'Album' || item.releaseType === 'EP' || item.releaseType === 'Promotional') && !item.audioUrl) return true;
    return false;
}
export function isStandaloneAudioTrack(item) {
    if (!item) return false;
    if (isVideoRecord(item)) return false;
    if (isAlbumContainerRecord(item)) return false;
    if (item.isAlbumTrack || Boolean(item.parentAlbumId)) return false;
    return true;
}
export function extractIndividualAudioTracks(catalog) {
    if (!Array.isArray(catalog)) return [];
    const individualTracks = [];
    const seenTrackKeys = new Set();
    catalog.forEach((item)=>{
        if (!item) return;
        if (isVideoRecord(item)) {
            return;
        }
        const hasSubTracks = Array.isArray(item.tracks) && item.tracks.length > 0;
        const isContainer = isAlbumContainerRecord(item);
        if (hasSubTracks) {
            item.tracks.forEach((t, idx)=>{
                if (!t) return;
                const subIsVideo = t.mediaType === 'video' || t.videoUrl && t.videoUrl.trim() !== '';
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
                        published: item.published !== false
                    });
                }
            });
        } else if (!isContainer) {
            const key = item.id || item.songTitle;
            if (!seenTrackKeys.has(key)) {
                seenTrackKeys.add(key);
                individualTracks.push({
                    ...item,
                    mediaType: 'audio'
                });
            }
        }
    });
    return individualTracks;
}
export function extractAlbumContainers(catalog) {
    if (!Array.isArray(catalog)) return [];
    return catalog.filter((item)=>!isVideoRecord(item) && isAlbumContainerRecord(item));
}
export function extractVideoReleases(catalog) {
    if (!Array.isArray(catalog)) return [];
    return catalog.filter((item)=>isVideoRecord(item));
}
