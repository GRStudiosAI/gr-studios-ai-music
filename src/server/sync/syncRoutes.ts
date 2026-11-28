import { extractIndividualAudioTracks, isAlbumContainerRecord } from '../../lib/catalogUtils';
import express from 'express';
import {
  publishSyncEvent,
  deliverWebhookEvent,
  retryPendingEvents,
  getSyncMonitoringStatus,
  getSyncConfig,
  updateSyncConfig,
} from './webhookDispatcher';
import { getEventsSince } from './eventOutbox';
import { verifyWebhookSignature } from './cryptoUtils';

export function createSyncRouter(db: any, verifyAdminAuth: (req: express.Request) => Promise<boolean>, s3ClientGetter?: () => any) {
  const router = express.Router();

  /**
   * Helper: Authenticates incoming request via either:
   * 1. Firebase Bearer token (Admin or verified email)
   * 2. Webhook HMAC-SHA256 signature in `x-gr-signature`
   */
  async function authenticateSyncRequest(req: express.Request): Promise<{ authorized: boolean; authType: string; reason?: string }> {
    // 1. Try Firebase Bearer Token
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
      const isAdmin = await verifyAdminAuth(req);
      if (isAdmin) {
        return { authorized: true, authType: 'firebase_bearer' };
      }
    }

    // 2. Try Webhook HMAC Signature
    const sigHeader = req.headers['x-gr-signature'] as string | undefined;
    if (sigHeader) {
      const config = getSyncConfig();
      const rawBody = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
      const verifyResult = verifyWebhookSignature(rawBody, sigHeader, config.webhookSecret);
      if (verifyResult.valid) {
        return { authorized: true, authType: 'hmac_signature' };
      } else {
        return { authorized: false, authType: 'hmac_signature', reason: verifyResult.reason };
      }
    }

    return { authorized: false, authType: 'none', reason: 'No valid authentication provided (Bearer token or x-gr-signature required).' };
  }

  // =========================================================================
  // 1. ANDROID APP CATALOG RETRIEVAL (Full & Delta Synchronization)
  // =========================================================================

  const asIsoDate = (value: any): string => {
    if (!value) return '';
    const date = typeof value?.toDate === 'function' ? value.toDate() : new Date(value);
    return Number.isNaN(date.getTime()) ? '' : date.toISOString();
  };

  const fetchPublishedDocs = async (collectionName: string): Promise<any[]> => {
    if (!db) return [];
    const snapshot = await db.collection(collectionName).where('published', '==', true).get();
    return snapshot.docs.map((doc: any) => ({ id: doc.id, ...doc.data() }))
      .filter((record: any) => record.published === true);
  };

  const fetchPublishedMovies = async (): Promise<any[]> => {
    if (!db) return [];
    const byPublished = await db.collection('movies').where('published', '==', true).get();
    const byStatus = await db.collection('movies').where('publicationStatus', '==', 'published').get();
    const records = new Map<string, any>();
    for (const doc of [...byPublished.docs, ...byStatus.docs]) {
      const data = doc.data();
      if (data.contentType === 'reel' || data.type === 'reel') continue;
      if (data.publicationStatus === 'archived' || data.publicationStatus === 'draft') continue;
      const isPublished = data.published === true || (data.published == null && data.publicationStatus === 'published');
      if (!isPublished) continue;
      records.set(doc.id, { id: doc.id, ...data });
    }
    return [...records.values()];
  };

  const toVideoItem = (record: any, source: 'movie' | 'catalog') => ({
    id: record.id,
    songTitle: record.songTitle || record.title || 'Untitled Video',
    title: record.title || record.songTitle || 'Untitled Video',
    artist: record.artist || record.artistName || record.creator || record.director || 'GR Studios AI',
    artistName: record.artistName || record.artist || record.creator || record.director || 'GR Studios AI',
    album: record.album || (source === 'movie' ? 'GR Studios AI Cinema' : 'Video Release'),
    genre: record.genre || 'Cinematic',
    description: record.description || record.synopsis || '',
    releaseDate: record.releaseDate || '',
    videoUrl: record.videoUrl || '',
    coverArtwork: record.coverArtwork || record.posterUrl || record.imageUrl || record.coverUrl || '',
    mediaType: 'video',
    mimeType: record.mimeType || 'video/mp4',
    published: true,
    source,
  });

  /**
   * GET /api/sync/feed
   * Read-only, published releases for the web and native activity feeds.
   * Items are derived from the authoritative catalog; no engagement is fabricated.
   */
  router.get('/feed', async (req, res) => {
    if (!db) return res.status(503).json({ error: 'Published feed is temporarily unavailable.' });
    try {
      const rawLimit = Number.parseInt(String(req.query.limit || '30'), 10);
      const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(rawLimit, 100)) : 30;
      const rawOffset = Number.parseInt(String(req.query.cursor || '0'), 10);
      const offset = Number.isFinite(rawOffset) ? Math.max(0, rawOffset) : 0;

      const [tracks, albums, movies] = await Promise.all([
        fetchPublishedDocs('artist_catalog'),
        fetchPublishedDocs('albums'),
        fetchPublishedMovies(),
      ]);

      const feed: any[] = [
        ...tracks.filter((item) => item.audioUrl || item.videoUrl).map((item) => {
          const isVideo = item.mediaType === 'video' || Boolean(item.videoUrl) || String(item.mimeType || '').startsWith('video/');
          const track = isVideo
            ? toVideoItem(item, 'catalog')
            : {
                id: item.id,
                songTitle: item.songTitle || item.title || 'Untitled Track',
                title: item.title || item.songTitle || 'Untitled Track',
                artist: item.artist || item.artistName || 'GR Studios AI',
                artistName: item.artistName || item.artist || 'GR Studios AI',
                album: item.album || 'Single',
                genre: item.genre || '',
                description: item.description || '',
                releaseDate: item.releaseDate || '',
                audioUrl: item.audioUrl || '',
                videoUrl: item.videoUrl || '',
                coverArtwork: item.coverArtwork || item.imageUrl || item.coverUrl || '',
                published: true,
              };
          return {
            id: `track:${item.id}`,
            artistName: track.artistName,
            timestamp: asIsoDate(item.releaseDate || item.publishedAt || item.updatedAt || item.createdAt),
            content: isVideo ? 'Published a video' : 'Published a track',
            contentType: isVideo ? 'video' : 'track',
            track,
          };
        }),
        ...albums.map((item) => {
          const albumTitle = item.name || item.title || 'Untitled Album';
          const albumTrackMap = new Map<string, any>();
          const embeddedTracks = Array.isArray(item.tracks) ? item.tracks : [];
          const catalogTracks = tracks.filter((track) =>
            (track.album || '').trim().toLowerCase() === albumTitle.trim().toLowerCase() ||
            (track.id && String(track.id).startsWith(`${item.id}-`))
          );
          for (const [index, track] of [...embeddedTracks, ...catalogTracks].entries()) {
            if (track.published === false) continue;
            const number = track.trackNumber || index + 1;
            const key = String(number);
            const current = albumTrackMap.get(key) || {};
            albumTrackMap.set(key, {
              id: track.id || current.id || `${item.id}-${number}`,
              title: track.title || track.songTitle || current.title || `Track ${number}`,
              songTitle: track.songTitle || track.title || current.songTitle || `Track ${number}`,
              trackNumber: number,
              audioUrl: track.audioUrl || current.audioUrl || '',
              videoUrl: track.videoUrl || current.videoUrl || '',
              coverArtwork: track.coverArtwork || current.coverArtwork || item.imageUrl || item.coverUrl || '',
              genre: track.genre || current.genre || item.genre || '',
              duration: track.duration || current.duration || '',
              published: true,
            });
          }
          const albumTracks = [...albumTrackMap.values()];
          const firstPlayableTrack = albumTracks.find((track: any) => track.audioUrl || track.videoUrl) || {};
          return {
            id: `album:${item.id}`,
            artistName: item.artistName || item.artist || 'GR Studios AI',
            timestamp: asIsoDate(item.releaseDate || item.publishedAt || item.updatedAt || item.createdAt),
            content: 'Published an album',
            contentType: 'album',
            track: {
              id: firstPlayableTrack.id || item.id,
              songTitle: firstPlayableTrack.songTitle || firstPlayableTrack.title || albumTitle,
              title: firstPlayableTrack.title || firstPlayableTrack.songTitle || albumTitle,
              artistName: item.artistName || item.artist || 'GR Studios AI',
              album: albumTitle,
              genre: firstPlayableTrack.genre || item.genre || '',
              description: item.description || '',
              releaseDate: item.releaseDate || '',
              audioUrl: firstPlayableTrack.audioUrl || item.audioUrl || '',
              videoUrl: firstPlayableTrack.videoUrl || item.videoUrl || '',
              coverArtwork: firstPlayableTrack.coverArtwork || item.imageUrl || item.coverUrl || '',
              published: true,
              releaseType: 'Album',
              tracks: albumTracks,
            },
          };
        }),
        ...movies.filter((item) => item.videoUrl).map((item) => {
          const track = toVideoItem(item, 'movie');
          return {
            id: `movie:${item.id}`,
            artistName: track.artistName,
            timestamp: asIsoDate(item.releaseDate || item.publishedAt || item.updatedAt || item.createdAt),
            content: 'Published a movie or video',
            contentType: 'video',
            track,
          };
        }),
      ].sort((a, b) => (Date.parse(b.timestamp) || 0) - (Date.parse(a.timestamp) || 0));

      const page = feed.slice(offset, offset + limit);
      const nextOffset = offset + page.length;
      return res.json({
        success: true,
        count: feed.length,
        limit,
        cursor: offset ? String(offset) : null,
        nextCursor: nextOffset < feed.length ? String(nextOffset) : null,
        feed: page,
      });
    } catch (err: any) {
      console.error('[SyncRoutes] Published feed query failed:', err?.message);
      return res.status(500).json({ error: 'Failed to fetch published feed.' });
    }
  });

  /** GET /api/sync/videos - published videos and movies from both catalog sources. */
  router.get('/videos', async (_req, res) => {
    if (!db) return res.status(503).json({ error: 'Published video catalog is temporarily unavailable.' });
    try {
      const [catalog, movies] = await Promise.all([
        fetchPublishedDocs('artist_catalog'),
        fetchPublishedMovies(),
      ]);
      const byId = new Map<string, any>();
      catalog
        .filter((record) => Boolean(record.videoUrl))
        .forEach((record) => byId.set(record.id, toVideoItem(record, 'catalog')));
      movies.filter((record) => Boolean(record.videoUrl)).forEach((record) => byId.set(`movie:${record.id}`, toVideoItem(record, 'movie')));
      return res.json({ success: true, count: byId.size, videos: [...byId.values()] });
    } catch (err: any) {
      console.error('[SyncRoutes] Published video query failed:', err?.message);
      return res.status(500).json({ error: 'Failed to fetch published videos.' });
    }
  });

  /**
   * GET /api/sync/catalog
   * Retrieves the authoritative music catalog for the Android app.
   * Supports `?since=<ISO_date>` for delta syncing.
   */
  router.get('/catalog', async (req, res) => {
    try {
      const sinceParam = req.query.since as string | undefined;
      const sinceTime = sinceParam ? new Date(sinceParam).getTime() : 0;

      let artistData: any = null;
      let tracks: any[] = [];
      let albums: any[] = [];

      if (db) {
        // Fetch Artist singleton from settings/artist
        try {
          const artistDoc = await db.collection('settings').doc('artist').get();
          if (artistDoc.exists) {
            artistData = artistDoc.data();
          }
        } catch (e: any) {
          console.warn('[SyncRoutes] Error loading settings/artist:', e?.message);
        }

        // Fetch published tracks from artist_catalog
        try {
          const tracksSnap = await db.collection('artist_catalog').where('published', '==', true).get();
          if (!tracksSnap.empty) {
            tracks = tracksSnap.docs.map((d: any) => ({
              id: d.id,
              ...d.data(),
            }));
          }
        } catch (e: any) {
          console.warn('[SyncRoutes] Error loading artist_catalog:', e?.message);
        }

        // Fetch albums
        try {
          const albumsSnap = await db.collection('albums').where('published', '==', true).get();
          if (!albumsSnap.empty) {
            albums = albumsSnap.docs.map((d: any) => ({
              id: d.id,
              ...d.data(),
            }));
          }
        } catch (e: any) {
          console.warn('[SyncRoutes] Error loading albums:', e?.message);
        }
      }

      // Delta filtering if `since` parameter was supplied
      if (sinceTime && !isNaN(sinceTime)) {
        tracks = tracks.filter((t) => {
          const tTime = t.updatedAt ? new Date(t.updatedAt).getTime() : 0;
          return tTime > sinceTime;
        });
        albums = albums.filter((a) => {
          const aTime = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
          return aTime > sinceTime;
        });
      }

      // Format tracks for audio playback compatibility on Android
      albums = [...albums, ...tracks.filter(t => isAlbumContainerRecord(t)).map(t => ({ ...t, name:t.songTitle, title:t.songTitle, imageUrl:t.coverArtwork }))];
      const formattedTracks = extractIndividualAudioTracks(tracks).map((t: any) => ({
        ownerUid: t.ownerUid || t.userId || '',
        userId: t.userId || t.ownerUid || '',
        artist: (t as any).artist || (t as any).artistName || t.credits || '',
        artistName: (t as any).artistName || (t as any).artist || t.credits || '',
        parentAlbumId: t.parentAlbumId || '',

        id: t.id,
        songTitle: t.songTitle || t.title || 'Untitled Track',
        trackNumber: t.trackNumber || 1,
        album: t.album || 'Single',
        genre: t.genre || 'Electronic',
        musicStyle: t.musicStyle || '',
        description: t.description || '',
        lyricsStatus: t.lyricsStatus || 'Instrumental',
        lyrics: t.lyrics || t.dossier?.lyrics || '',
        audioUrl: t.audioUrl || '',
        videoUrl: t.videoUrl || '',
        coverArtwork: t.coverArtwork || t.imageUrl || '',
        streamingLinks: t.streamingLinks || { soundcloud: t.soundCloudUrl || '' },
        explicit: Boolean(t.explicit),
        displayOrder: t.displayOrder || 0,
        published: t.published !== false,
        updatedAt: t.updatedAt || new Date().toISOString(),
      }));

      // Generate version hash from latest timestamp
      const serverTimestamp = new Date().toISOString();
      const latestTrackUpdate = tracks.reduce((max, t) => {
        const time = t.updatedAt ? new Date(t.updatedAt).getTime() : 0;
        return Math.max(max, time);
      }, 0);

      const catalogVersion = `v_${latestTrackUpdate || Date.now()}`;

      return res.json({
        success: true,
        catalogVersion,
        serverTimestamp,
        isDelta: Boolean(sinceTime),
        count: {
          tracks: formattedTracks.length,
          albums: albums.length,
        },
        artist: artistData || {
          artistName: 'Zephyris',
          artistBrand: 'ZPHRIS',
          label: 'GR Studios AI Recordings',
          location: 'San Francisco, CA',
          website: 'https://grstudios.shop',
        },
        tracks: formattedTracks,
        albums,
      });
    } catch (err: any) {
      console.error('[SyncRoutes] Catalog error:', err);
      return res.status(500).json({ error: 'Failed to fetch catalog', details: err.message });
    }
  });

  /**
   * GET /api/sync/events
   * Query synchronization events since timestamp or cursor.
   * Enables Android app to retrieve missed events during network reconnects.
   */
  router.get('/events', async (req, res) => {
    try {
      const since = req.query.since as string | undefined;
      const limit = Math.min(parseInt((req.query.limit as string) || '50', 10), 100);

      const events = await getEventsSince(since, limit);

      return res.json({
        success: true,
        count: events.length,
        since: since || null,
        serverTimestamp: new Date().toISOString(),
        events,
      });
    } catch (err: any) {
      return res.status(500).json({ error: 'Failed to fetch events', details: err.message });
    }
  });

  /**
   * GET /api/sync/track/:id
   * Single track detail query.
   */
  router.get('/track/:id', async (req, res) => {
    const trackId = req.params.id;
    if (!trackId) return res.status(400).json({ error: 'Track ID required' });

    try {
      if (db) {
        const docSnap = await db.collection('artist_catalog').doc(trackId).get();
        if (docSnap.exists && docSnap.data().published === true) {
          return res.json({ success: true, track: { id: docSnap.id, ...docSnap.data() } });
        }
      }
      return res.status(404).json({ error: 'Track not found' });
    } catch (err: any) {
      return res.status(500).json({ error: 'Failed to fetch track', details: err.message });
    }
  });

  // =========================================================================
  // 2. APP-ORIGINATED UPDATES (Android -> Website Synchronization)
  // =========================================================================

  /**
   * POST /api/sync/android/track
   * Saves updates originated from the Android app to the authoritative catalog.
   */
  router.post('/android/track', async (req, res) => {
    const auth = await authenticateSyncRequest(req);
    if (!auth.authorized) {
      return res.status(401).json({ error: 'Unauthorized', reason: auth.reason });
    }

    const { trackId, songTitle, album, genre, musicStyle, description, lyrics, audioUrl, coverArtwork, explicit, published, updatedAt } = req.body;

    if (!trackId) {
      return res.status(400).json({ error: 'trackId is required.' });
    }

    try {
      const serverNow = new Date().toISOString();
      const payload: Record<string, any> = {
        id: trackId,
        updatedAt: updatedAt || serverNow,
        lastUpdatedBy: 'android_app',
      };

      if (songTitle !== undefined) payload.songTitle = songTitle;
      if (album !== undefined) payload.album = album;
      if (genre !== undefined) payload.genre = genre;
      if (musicStyle !== undefined) payload.musicStyle = musicStyle;
      if (description !== undefined) payload.description = description;
      if (lyrics !== undefined) {
        payload.lyrics = lyrics;
        payload.lyricsStatus = 'Available';
      }
      if (audioUrl !== undefined) payload.audioUrl = audioUrl;
      if (coverArtwork !== undefined) payload.coverArtwork = coverArtwork;
      if (explicit !== undefined) payload.explicit = Boolean(explicit);
      if (published !== undefined) payload.published = Boolean(published);

      // Stale Update Protection: Verify if incoming version is older than existing record
      if (db) {
        const existingDoc = await db.collection('artist_catalog').doc(trackId).get();
        if (existingDoc.exists) {
          const existingData = existingDoc.data();
          if (existingData?.updatedAt && payload.updatedAt && new Date(payload.updatedAt).getTime() < new Date(existingData.updatedAt).getTime()) {
            return res.status(409).json({
              error: 'Conflict: Stale update rejected. Record on server is newer than incoming update.',
              serverUpdatedAt: existingData.updatedAt,
            });
          }
        }

        // Persist to authoritative Firestore collection
        await db.collection('artist_catalog').doc(trackId).set(payload, { merge: true });
      }

      // Publish backend synchronization event with origin: 'android' (prevents loop)
      const event = await publishSyncEvent(
        'track.updated',
        trackId,
        {
          trackId,
          songTitle: payload.songTitle,
          album: payload.album,
          genre: payload.genre,
          audioUrl: payload.audioUrl,
          coverArtwork: payload.coverArtwork,
          updatedAt: payload.updatedAt,
        },
        'android'
      );

      return res.json({
        success: true,
        message: 'Track synchronized from Android app to website successfully.',
        recordId: trackId,
        eventId: event.eventId,
        updatedAt: payload.updatedAt,
      });
    } catch (err: any) {
      console.error('[SyncRoutes] Android track update error:', err);
      return res.status(500).json({ error: 'Failed to update track', details: err.message });
    }
  });

  /**
   * POST /api/sync/android/artist
   * Saves artist profile updates originated from Android app.
   */
  router.post('/android/artist', async (req, res) => {
    const auth = await authenticateSyncRequest(req);
    if (!auth.authorized) {
      return res.status(401).json({ error: 'Unauthorized', reason: auth.reason });
    }

    const { artistName, artistBrand, shortDescription, biography, creativePhilosophy, location, website, photoUrl, coverUrl, updatedAt } = req.body;

    try {
      const serverNow = new Date().toISOString();
      const payload: Record<string, any> = {
        updatedAt: updatedAt || serverNow,
        lastUpdatedBy: 'android_app',
      };

      if (artistName !== undefined) payload.artistName = artistName;
      if (artistBrand !== undefined) payload.artistBrand = artistBrand;
      if (shortDescription !== undefined) payload.shortDescription = shortDescription;
      if (biography !== undefined) payload.biography = biography;
      if (creativePhilosophy !== undefined) payload.creativePhilosophy = creativePhilosophy;
      if (location !== undefined) payload.location = location;
      if (website !== undefined) payload.website = website;
      if (photoUrl !== undefined) payload.photoUrl = photoUrl;
      if (coverUrl !== undefined) payload.coverUrl = coverUrl;

      if (db) {
        await db.collection('settings').doc('artist').set(payload, { merge: true });
      }

      const event = await publishSyncEvent(
        'artist.updated',
        'settings_artist',
        {
          artistName: payload.artistName,
          artistBrand: payload.artistBrand,
          shortDescription: payload.shortDescription,
          photoUrl: payload.photoUrl,
          coverUrl: payload.coverUrl,
          updatedAt: payload.updatedAt,
        },
        'android'
      );

      return res.json({
        success: true,
        message: 'Artist profile synchronized from Android app successfully.',
        eventId: event.eventId,
        updatedAt: payload.updatedAt,
      });
    } catch (err: any) {
      return res.status(500).json({ error: 'Failed to update artist profile', details: err.message });
    }
  });

  /**
   * POST /api/sync/android/webhook
   * Generic incoming webhook from Android app server or event processor.
   * Validates HMAC signature and processes change.
   */
  router.post('/android/webhook', async (req, res) => {
    const sigHeader = req.headers['x-gr-signature'] as string | undefined;
    const config = getSyncConfig();
    const rawBody = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);

    const verification = verifyWebhookSignature(rawBody, sigHeader, config.webhookSecret);
    if (!verification.valid) {
      return res.status(401).json({
        error: 'Invalid webhook signature or expired timestamp',
        reason: verification.reason,
      });
    }

    const { eventId, eventType, recordId, data } = req.body;
    if (!eventType || !recordId) {
      return res.status(400).json({ error: 'Missing required eventType or recordId in webhook payload.' });
    }

    console.log(`[SyncWebhook] Received verified Android webhook event: ${eventType} (ID: ${eventId || 'n/a'})`);

    try {
      // Handle known event types
      if (eventType === 'track.updated' || eventType === 'track.created') {
        if (db && data) {
          await db.collection('artist_catalog').doc(recordId).set({
            ...data,
            id: recordId,
            updatedAt: new Date().toISOString(),
            lastUpdatedBy: 'android_webhook',
          }, { merge: true });
        }
      } else if (eventType === 'artist.updated') {
        if (db && data) {
          await db.collection('settings').doc('artist').set({
            ...data,
            updatedAt: new Date().toISOString(),
            lastUpdatedBy: 'android_webhook',
          }, { merge: true });
        }
      }

      // Record in outbox with origin: 'android' so it doesn't bounce back
      await publishSyncEvent(
        eventType,
        recordId,
        data || {},
        'android'
      );

      return res.json({
        success: true,
        status: 'processed',
        eventType,
        recordId,
        processedAt: new Date().toISOString(),
      });
    } catch (err: any) {
      console.error('[SyncWebhook] Error processing incoming event:', err);
      return res.status(500).json({ error: 'Webhook processing failed', details: err.message });
    }
  });

  // =========================================================================
  // 3. WEBSITE-SIDE CHANGE EVENT EMITTER (Called after UI/DB updates succeed)
  // =========================================================================

  /**
   * POST /api/sync/events/emit
   * Invoked after authoritative changes succeed on the website.
   * Authenticated via Admin bearer token.
   */
  router.post('/events/emit', async (req, res) => {
    const isAdmin = await verifyAdminAuth(req);
    if (!isAdmin) {
      return res.status(403).json({ error: 'Unauthorized: Administrator or Artist authorization required.' });
    }

    const { eventType, recordId, data } = req.body;
    if (!eventType || !recordId) {
      return res.status(400).json({ error: 'Missing eventType or recordId in payload.' });
    }

    const validTypes = [
      'artist.updated',
      'track.created',
      'track.updated',
      'track.deleted',
      'album.created',
      'album.updated',
      'artwork.updated',
      'music.uploaded',
      'catalog.updated',
    ];

    if (!validTypes.includes(eventType)) {
      return res.status(400).json({ error: `Unsupported eventType: ${eventType}` });
    }

    try {
      const event = await publishSyncEvent(eventType, recordId, data || {}, 'website');
      return res.json({
        success: true,
        eventId: event.eventId,
        eventType: event.eventType,
        deliveryStatus: event.deliveryStatus,
        timestamp: event.timestamp,
      });
    } catch (err: any) {
      return res.status(500).json({ error: 'Failed to publish event', details: err.message });
    }
  });

  // =========================================================================
  // 4. ADMINISTRATIVE MONITORING, TESTING & CONFIGURATION
  // =========================================================================

  /**
   * GET /api/sync/status
   * Monitoring overview of webhook dispatch health, outbox queue, and stats.
   */
  router.get('/status', async (req, res) => {
    const isAdmin = await verifyAdminAuth(req);
    if (!isAdmin) {
      return res.status(403).json({ error: 'Unauthorized. Admin credentials required.' });
    }

    try {
      const status = await getSyncMonitoringStatus();
      return res.json({ success: true, ...status });
    } catch (err: any) {
      return res.status(500).json({ error: 'Failed to read sync status', details: err.message });
    }
  });

  /**
   * POST /api/sync/retry
   * Triggers an immediate retry pass for pending or failed events.
   */
  router.post('/retry', async (req, res) => {
    const isAdmin = await verifyAdminAuth(req);
    if (!isAdmin) {
      return res.status(403).json({ error: 'Unauthorized.' });
    }

    try {
      const result = await retryPendingEvents();
      return res.json({ success: true, ...result });
    } catch (err: any) {
      return res.status(500).json({ error: 'Retry pass failed', details: err.message });
    }
  });

  /**
   * POST /api/sync/test-ping
   * Sends a synthetic 'ping' webhook to test target endpoint connectivity and signature.
   */
  router.post('/test-ping', async (req, res) => {
    const isAdmin = await verifyAdminAuth(req);
    if (!isAdmin) {
      return res.status(403).json({ error: 'Unauthorized.' });
    }

    const testEvent = {
      eventId: `evt_test_${Date.now()}`,
      eventType: 'catalog.updated' as const,
      recordId: 'ping_test',
      schemaVersion: '1.0',
      timestamp: new Date().toISOString(),
      data: {
        message: 'GR Studios AI Android sync ping verification',
        environment: process.env.NODE_ENV || 'production',
        testId: Math.random().toString(36).substring(2, 8),
      },
      origin: 'website' as const,
    };

    const delivery = await deliverWebhookEvent(testEvent);
    return res.json({
      success: delivery.success,
      delivery,
      testEventId: testEvent.eventId,
    });
  });

  /**
   * POST /api/sync/config
   * Updates webhook configuration.
   */
  router.post('/config', async (req, res) => {
    const isAdmin = await verifyAdminAuth(req);
    if (!isAdmin) {
      return res.status(403).json({ error: 'Unauthorized.' });
    }

    const { webhookUrl, enabled } = req.body;
    updateSyncConfig({
      ...(webhookUrl !== undefined ? { webhookUrl: String(webhookUrl).trim() } : {}),
      ...(enabled !== undefined ? { enabled: Boolean(enabled) } : {}),
    });

    const config = getSyncConfig();
    return res.json({
      success: true,
      message: 'Synchronization configuration updated successfully.',
      config: {
        webhookUrl: config.webhookUrl,
        enabled: config.enabled,
        hasSecret: config.hasSecret,
      },
    });
  });

  return router;
}
