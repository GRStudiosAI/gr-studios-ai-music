import { apiFetch } from "../../../packages/api-client/index.mjs";
/**
 * Cloudflare R2 Client Utilities for GR Studios AI
 */

import { auth } from './firebase';
import { 
  R2MusicBackup, 
  MovieRecord, 
  DiscoveredMusicItem, 
  BackupScanResponse, 
  PreSyncTestResult, 
  MusicRelease 
} from '../types/artist';

export interface R2ConfigStatus {
  configured: boolean;
  musicBucket: string;
  moviesBucket: string;
  accountIdConfigured: boolean;
  accessKeyConfigured: boolean;
  musicBaseUrl?: string;
  moviesBaseUrl?: string;
  missingConfig?: string[];
}

async function getAdminAuthHeader(): Promise<Record<string, string>> {
  const currentUser = auth.currentUser;
  if (!currentUser) return {};
  try {
    const idToken = await currentUser.getIdToken();
    return { Authorization: `Bearer ${idToken}` };
  } catch (e) {
    console.warn('Failed to get auth token:', e);
    return {};
  }
}

/**
 * Fetch current Cloudflare R2 connection & configuration status
 */
export async function fetchR2Status(): Promise<R2ConfigStatus> {
  try {
    const headers = await getAdminAuthHeader();
    const res = await apiFetch('/api/r2/status', { headers });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (e) {
    console.warn('Could not read R2 status:', e);
    return {
      configured: false,
      musicBucket: 'gr-studios-music-backup',
      moviesBucket: 'gr-studios-movies',
      accountIdConfigured: false,
      accessKeyConfigured: false,
    };
  }
}

/**
 * Backup an individual track audio master to Cloudflare R2 music bucket
 */
export async function backupTrackToR2(
  trackId: string,
  songTitle: string,
  audioUrl: string
): Promise<{ success: boolean; backup?: R2MusicBackup; error?: string }> {
  try {
    const authHeaders = await getAdminAuthHeader();
    const res = await apiFetch('/api/r2/music/backup-track', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
      },
      body: JSON.stringify({ trackId, songTitle, audioUrl }),
    });

    const data = await res.json();
    if (!res.ok) {
      return { success: false, error: data.error || data.details || `HTTP ${res.status}` };
    }
    return { success: true, backup: data.backup };
  } catch (err: any) {
    return { success: false, error: err.message || 'R2 backup request failed' };
  }
}

/**
 * Batch backup list of tracks to Cloudflare R2
 */
export async function backupBatchToR2(
  tracks: Array<{ id: string; songTitle: string; audioUrl?: string }>
): Promise<{
  success: boolean;
  results: Array<{ trackId: string; success: boolean; backup?: R2MusicBackup; error?: string }>;
}> {
  try {
    const authHeaders = await getAdminAuthHeader();
    const res = await apiFetch('/api/r2/music/backup-batch', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
      },
      body: JSON.stringify({ tracks }),
    });

    const data = await res.json();
    if (!res.ok) {
      return { success: false, results: [] };
    }
    return { success: true, results: data.results || [] };
  } catch (err) {
    return { success: false, results: [] };
  }
}

/**
 * Fetch all music backup records from Firestore via API
 */
export async function fetchR2MusicBackups(): Promise<Record<string, R2MusicBackup>> {
  try {
    const res = await apiFetch('/api/r2/music/backup-status');
    if (!res.ok) return {};
    const data = await res.json();
    return data.backups || {};
  } catch (e) {
    return {};
  }
}

/**
 * Generate presigned upload URL for movie video file
 */
export async function getPresignedMovieUploadUrl(
  fileName: string,
  contentType: string,
  fileSize: number
): Promise<{
  success: boolean;
  uploadUrl?: string;
  objectKey?: string;
  bucket?: string;
  publicUrl?: string;
  error?: string;
}> {
  try {
    const authHeaders = await getAdminAuthHeader();
    const res = await apiFetch('/api/r2/movies/get-presigned-url', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
      },
      body: JSON.stringify({ fileName, contentType, fileSize }),
    });

    const data = await res.json();
    if (!res.ok) {
      return { success: false, error: data.error || data.details || `HTTP ${res.status}` };
    }

    return {
      success: true,
      uploadUrl: data.uploadUrl,
      objectKey: data.objectKey,
      bucket: data.bucket,
      publicUrl: data.publicUrl,
    };
  } catch (err: any) {
    return { success: false, error: err.message || 'Presigned URL request failed' };
  }
}

/**
 * Upload movie file directly to Cloudflare R2 using presigned URL with progress tracking
 */
export async function uploadMovieFileToR2(
  file: File,
  onProgress?: (progress: number) => void
): Promise<{ success: boolean; objectKey?: string; publicUrl?: string; error?: string }> {
  // 1. Get presigned URL
  const presigned = await getPresignedMovieUploadUrl(file.name, file.type, file.size);
  if (!presigned.success || !presigned.uploadUrl) {
    return { success: false, error: presigned.error || 'Failed to generate R2 presigned upload URL' };
  }

  // 2. Upload directly to Cloudflare R2 via XMLHttpRequest for progress tracking
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', presigned.uploadUrl!, true);
    if (file.type) {
      xhr.setRequestHeader('Content-Type', file.type);
    }

    if (xhr.upload && onProgress) {
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) {
          const percent = Math.round((e.loaded / e.total) * 100);
          onProgress(percent);
        }
      };
    }

    xhr.onload = async () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        // 3. Verify upload on server
        const verifyRes = await verifyR2MovieUpload(presigned.objectKey!);
        if (verifyRes.success) {
          resolve({
            success: true,
            objectKey: presigned.objectKey,
            publicUrl: verifyRes.publicUrl || presigned.publicUrl,
          });
        } else {
          resolve({ success: false, error: 'Upload completed but server object verification failed' });
        }
      } else {
        resolve({ success: false, error: `R2 Direct Upload HTTP ${xhr.status}: ${xhr.statusText}` });
      }
    };

    xhr.onerror = () => {
      resolve({ success: false, error: 'Network error during Cloudflare R2 movie upload' });
    };

    xhr.onabort = () => {
      resolve({ success: false, error: 'Movie upload was cancelled' });
    };

    xhr.send(file);
  });
}

/**
 * Verify movie object exists in R2 movies bucket
 */
export async function verifyR2MovieUpload(
  objectKey: string
): Promise<{ success: boolean; size?: number; contentType?: string; publicUrl?: string; error?: string }> {
  try {
    const authHeaders = await getAdminAuthHeader();
    const res = await apiFetch('/api/r2/movies/verify-upload', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
      },
      body: JSON.stringify({ objectKey }),
    });

    const data = await res.json();
    if (!res.ok) {
      return { success: false, error: data.error || 'Verification failed' };
    }

    return {
      success: true,
      size: data.size,
      contentType: data.contentType,
      publicUrl: data.publicUrl,
    };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/**
 * Save / Update movie record metadata
 */
export async function saveMovieRecord(
  movie: MovieRecord
): Promise<{ success: boolean; movie?: MovieRecord; error?: string }> {
  try {
    const authHeaders = await getAdminAuthHeader();
    const res = await apiFetch('/api/r2/movies/save', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
      },
      body: JSON.stringify(movie),
    });

    const data = await res.json();
    if (!res.ok) {
      return { success: false, error: data.error || 'Failed to save movie record' };
    }
    return { success: true, movie: data.movie };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/**
 * Fetch all published or administrative movies
 */
export async function fetchMovies(): Promise<MovieRecord[]> {
  try {
    const res = await apiFetch('/api/r2/movies/list');
    if (!res.ok) {
      console.error('Failed to load Music movies:', res.status);
      return [];
    }

    const data = await res.json();
    const movies = Array.isArray(data.movies) ? data.movies : [];

    return movies.map((movie: any) => {
      const isPublished =
        movie.published === true ||
        movie.publicationStatus === 'published';

      return {
        ...movie,
        published: isPublished,
        publicationStatus: isPublished ? 'published' : 'draft',
        description: movie.description || movie.synopsis || '',
        synopsis: movie.synopsis || movie.description || '',
        ownerUid: movie.ownerUid || movie.userId || '',
        userId: movie.userId || movie.ownerUid || '',
      };
    });
  } catch (error) {
    console.error('Failed to fetch Music movies:', error);
    return [];
  }
}

/**
 * Delete movie object from R2 and Firestore
 */
export async function deleteMovieRecord(
  movieId: string,
  objectKey: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const authHeaders = await getAdminAuthHeader();
    const res = await apiFetch(`/api/r2/movies/${movieId}?objectKey=${encodeURIComponent(objectKey)}`, {
      method: 'DELETE',
      headers: authHeaders,
    });

    const data = await res.json();
    if (!res.ok) return { success: false, error: data.error || 'Delete failed' };
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/**
 * Automatically scan & discover all eligible music files in Supabase storage and catalog
 */
export async function scanMusicFilesForBackup(catalogTracks?: MusicRelease[]): Promise<BackupScanResponse> {
  try {
    const authHeaders = await getAdminAuthHeader();
    const res = await apiFetch('/api/r2/music/scan', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
      },
      body: JSON.stringify({ catalogTracks }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || data.details || `HTTP ${res.status}`);
    }
    return data;
  } catch (err: any) {
    console.error('Scan error:', err);
    return {
      success: false,
      totalDiscovered: 0,
      eligibleFiles: [],
      summary: {
        total: 0,
        wavCount: 0,
        mp3Count: 0,
        otherCount: 0,
        totalBytes: 0,
        alreadyBackedUp: 0,
        pending: 0,
        failed: 0,
      },
    };
  }
}

/**
 * Execute pre-sync verification test on 1 WAV and 1 MP3 before permitting bulk sync
 */
export async function runPreSyncVerificationTest(): Promise<PreSyncTestResult> {
  try {
    const authHeaders = await getAdminAuthHeader();
    const res = await apiFetch('/api/r2/music/test-sync', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
      },
    });

    const data = await res.json();
    if (!res.ok) {
      return {
        success: false,
        testedAt: new Date().toISOString(),
        moviesIsolationVerified: false,
        idempotencyVerified: false,
        sourceSupabasePlayable: false,
        readyForBulkBackup: false,
        details: [data.error || data.details || `HTTP ${res.status}`],
      };
    }
    return data;
  } catch (err: any) {
    return {
      success: false,
      testedAt: new Date().toISOString(),
      moviesIsolationVerified: false,
      idempotencyVerified: false,
      sourceSupabasePlayable: false,
      readyForBulkBackup: false,
      details: [err.message || 'Pre-sync verification test request failed'],
    };
  }
}

/**
 * Sync a single music file to Cloudflare R2
 */
export async function syncSingleMusicFileToR2(file: {
  objectPath: string;
  sourceUrl: string;
  trackId?: string;
  songTitle?: string;
  album?: string;
}): Promise<{ success: boolean; backup?: R2MusicBackup; error?: string }> {
  try {
    const authHeaders = await getAdminAuthHeader();
    const res = await apiFetch('/api/r2/music/sync-file', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
      },
      body: JSON.stringify(file),
    });

    const data = await res.json();
    if (!res.ok) {
      return { success: false, error: data.error || data.details || `HTTP ${res.status}` };
    }
    return { success: true, backup: data.backup };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to sync music file' };
  }
}

/**
 * Bulk sync a list of eligible music files to Cloudflare R2
 */
export async function bulkSyncMusicFilesToR2(
  files: DiscoveredMusicItem[],
  onProgress?: (completed: number, total: number, currentItem?: DiscoveredMusicItem) => void
): Promise<{
  success: boolean;
  processed: number;
  successful: number;
  failed: number;
  results: Array<{ objectPath: string; success: boolean; backup?: R2MusicBackup; error?: string }>;
}> {
  const results: Array<{ objectPath: string; success: boolean; backup?: R2MusicBackup; error?: string }> = [];
  let successful = 0;
  let failed = 0;

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    if (onProgress) {
      onProgress(i, files.length, file);
    }

    const res = await syncSingleMusicFileToR2({
      objectPath: file.objectPath,
      sourceUrl: file.sourceUrl,
      trackId: file.trackId,
      songTitle: file.songTitle,
      album: file.album,
    });

    if (res.success) {
      successful++;
      results.push({ objectPath: file.objectPath, success: true, backup: res.backup });
    } else {
      failed++;
      results.push({ objectPath: file.objectPath, success: false, error: res.error });
    }
  }

  if (onProgress) {
    onProgress(files.length, files.length);
  }

  return {
    success: failed === 0,
    processed: files.length,
    successful,
    failed,
    results,
  };
}

/**
 * Verify a backup object in Cloudflare R2 against Supabase source
 */
export async function verifyBackupFileOnR2(
  objectPath: string,
  sourceUrl: string
): Promise<{ verified: boolean; sourceSize?: number; r2Size?: number; etag?: string; error?: string }> {
  try {
    const authHeaders = await getAdminAuthHeader();
    const res = await apiFetch('/api/r2/music/verify-file', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
      },
      body: JSON.stringify({ objectPath, sourceUrl }),
    });

    const data = await res.json();
    if (!res.ok) {
      return { verified: false, error: data.error || `HTTP ${res.status}` };
    }
    return data;
  } catch (err: any) {
    return { verified: false, error: err.message };
  }
}

