import { apiFetch } from "../../../packages/api-client/index.mjs";
import { db, auth, handleFirestoreError, OperationType } from '../lib/firebase';
import { doc, updateDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';

/**
 * Universal deletion helper that invokes the secure backend deletion endpoint,
 * verifying authenticated ownership, performing database deletion, and safely
 * cleaning up Cloudflare R2 media.
 */
async function executeSecureDelete(
  collection: 'artist_catalog' | 'albums' | 'playlists' | 'movies',
  id: string,
  bucket?: string,
  objectKey?: string
): Promise<void> {
  const token = await auth.currentUser?.getIdToken();
  if (!token) {
    throw new Error('Authentication required. Please sign in to delete content.');
  }

  const queryParams = new URLSearchParams();
  if (bucket) queryParams.append('bucket', bucket);
  if (objectKey) queryParams.append('objectKey', objectKey);

  const url = `/api/music/catalog/${collection}/${encodeURIComponent(id)}${queryParams.toString() ? `?${queryParams.toString()}` : ''}`;
  let response = await apiFetch(url, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${token}`
    }
  });

  // Fallback to legacy path if ever needed
  if (response.status === 404) {
    const fallbackUrl = `/api/music/catalog-fixed/${collection}/${encodeURIComponent(id)}${queryParams.toString() ? `?${queryParams.toString()}` : ''}`;
    const fallbackRes = await apiFetch(fallbackUrl, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`
      }
    });
    if (fallbackRes.ok || fallbackRes.status !== 404) {
      response = fallbackRes;
    }
  }

  const resData = await response.json().catch(() => ({}));

  if (!response.ok) {
    const errorMsg = resData.error || resData.details || `Failed to delete ${collection}/${id} (${response.status})`;
    throw new Error(errorMsg);
  }
}

export const updateTrackMetadata = async (trackId: string, data: any) => {
  const path = `artist_catalog/${trackId}`;
  try {
    await updateDoc(doc(db, 'artist_catalog', trackId), { ...data, updatedAt: serverTimestamp() });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
};

export const deleteTrack = async (trackId: string, bucket?: string, objectKey?: string) => {
  try {
    await executeSecureDelete('artist_catalog', trackId, bucket, objectKey);
  } catch (err) {
    console.error(`[deleteTrack] Server deletion failed for ${trackId}:`, err);
    throw err;
  }
};

export const updateAlbumMetadata = async (albumId: string, data: any) => {
  const docId = albumId.startsWith('album-db-') ? albumId.replace('album-db-', '') : albumId;
  const path = `albums/${docId}`;
  try {
    await updateDoc(doc(db, 'albums', docId), { ...data, updatedAt: serverTimestamp() });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
};

export const deleteAlbum = async (albumId: string, bucket?: string, objectKey?: string) => {
  const docId = albumId.startsWith('album-db-') ? albumId.replace('album-db-', '') : albumId;
  try {
    await executeSecureDelete('albums', docId, bucket, objectKey);
  } catch (err) {
    console.error(`[deleteAlbum] Server deletion failed for ${docId}:`, err);
    throw err;
  }
};

export const updatePlaylistMetadata = async (playlistId: string, data: any) => {
  const path = `playlists/${playlistId}`;
  try {
    await updateDoc(doc(db, 'playlists', playlistId), { ...data, updatedAt: serverTimestamp() });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
};

export const deletePlaylist = async (playlistId: string) => {
  try {
    await executeSecureDelete('playlists', playlistId);
  } catch (err) {
    console.error(`[deletePlaylist] Server deletion failed for ${playlistId}:`, err);
    throw err;
  }
};

export const deleteMovie = async (movieId: string, objectKey?: string) => {
  try {
    await executeSecureDelete('movies', movieId, 'movies', objectKey);
  } catch (err) {
    console.error(`[deleteMovie] Server deletion failed for ${movieId}:`, err);
    throw err;
  }
};
