import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { 
  doc, 
  getDoc, 
  setDoc, 
  collection,
  onSnapshot, 
  getDocs, 
  deleteDoc, 
  serverTimestamp,
  writeBatch,
  query,
  orderBy,
  where
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { getVisibleDocuments } from '../lib/visibleDocuments';
import { supabase } from '../lib/supabase';
import { resolveMediaUrl } from '../lib/mediaUtils';
import { fetchMovies } from '../lib/r2Client';
import { useAuth } from './AuthContext';
import {
  ArtistProfile,
  ArtistImage,
  MusicRelease,
  AlbumRecord,
  ArtistAnnouncement,
} from '../types/artist';
import { emitSyncChangeEvent } from '../lib/syncNotifier';
import { deleteTrack, deleteAlbum } from '../lib/music-management';
import {
  INITIAL_ARTIST_PROFILE,
  INITIAL_ARTIST_IMAGES,
  INITIAL_MUSIC_CATALOG,
  INITIAL_ANNOUNCEMENTS,
} from '../data/initialArtistData';

interface ArtistContextType {
  profile: ArtistProfile;
  images: ArtistImage[];
  catalog: MusicRelease[];
  announcements: ArtistAnnouncement[];
  loading: boolean;
  featuredImage: ArtistImage | undefined;
  saveProfile: (profile: ArtistProfile) => Promise<void>;
  saveImage: (image: ArtistImage) => Promise<void>;
  deleteImage: (id: string) => Promise<void>;
  setFeaturedImage: (id: string) => Promise<void>;
  reorderImages: (images: ArtistImage[]) => Promise<void>;
  saveCatalogItem: (item: MusicRelease) => Promise<void>;
  deleteCatalogItem: (id: string, bucket?: string, objectKey?: string) => Promise<void>;
  reorderCatalog: (items: MusicRelease[]) => Promise<void>;
  saveAlbum: (album: AlbumRecord) => Promise<void>;
  saveAnnouncement: (announcement: ArtistAnnouncement) => Promise<void>;
  deleteAnnouncement: (id: string) => Promise<void>;
  resetToDefaults: () => Promise<void>;
  refreshCatalog: () => Promise<void>;
}

const ArtistContext = createContext<ArtistContextType | undefined>(undefined);

const LOCAL_STORAGE_KEYS = {
  PROFILE: 'grstudios_artist_profile_cache',
  IMAGES: 'grstudios_artist_images_cache',
  CATALOG: 'grstudios_artist_catalog_cache',
  ANNOUNCEMENTS: 'grstudios_artist_announcements_cache',
};

export const ArtistProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const activeUserUid = useRef(user?.uid);
  activeUserUid.current = user?.uid;
  
  // Initialize state with localStorage cached values or initial defaults
  const [profile, setProfile] = useState<ArtistProfile>(() => {
    try {
      const cached = localStorage.getItem(LOCAL_STORAGE_KEYS.PROFILE);
      if (cached) return JSON.parse(cached);
    } catch (e) {
      console.warn('Could not read cached profile:', e);
    }
    return INITIAL_ARTIST_PROFILE;
  });

  const [images, setImages] = useState<ArtistImage[]>(() => {
    try {
      const cached = localStorage.getItem(LOCAL_STORAGE_KEYS.IMAGES);
      if (cached) return JSON.parse(cached);
    } catch (e) {
      console.warn('Could not read cached images:', e);
    }
    return INITIAL_ARTIST_IMAGES;
  });

  const [catalog, setCatalog] = useState<MusicRelease[]>(() => {
    try {
      const cached = localStorage.getItem(LOCAL_STORAGE_KEYS.CATALOG);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.every(p => !p.id?.startsWith('track-shadowpulse') && !p.id?.startsWith('track-vocal'))) {
          return parsed.filter((item: MusicRelease) => item.published === true);
        } else {
          localStorage.removeItem(LOCAL_STORAGE_KEYS.CATALOG);
        }
      }
    } catch (e) {
      console.warn('Could not read cached catalog:', e);
    }
    return [];
  });

  const [announcements, setAnnouncements] = useState<ArtistAnnouncement[]>(() => {
    try {
      const cached = localStorage.getItem(LOCAL_STORAGE_KEYS.ANNOUNCEMENTS);
      if (cached) return JSON.parse(cached);
    } catch (e) {
      console.warn('Could not read cached announcements:', e);
    }
    return INITIAL_ANNOUNCEMENTS;
  });

  const [loading, setLoading] = useState(true);

  // Sync to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEYS.PROFILE, JSON.stringify(profile));
    } catch {}
  }, [profile]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEYS.IMAGES, JSON.stringify(images));
    } catch {}
  }, [images]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEYS.CATALOG, JSON.stringify(catalog.filter(item => item.published === true)));
    } catch {}
  }, [catalog]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEYS.ANNOUNCEMENTS, JSON.stringify(announcements));
    } catch {}
  }, [announcements]);

  // Load from Firestore
  useEffect(() => {
    const fetchData = async () => {
      try {
        // Fetch Profile
        const profileRef = doc(db, 'settings', 'artist');
        const profileSnap = await getDoc(profileRef);
        if (profileSnap.exists()) {
          const remoteProfile = profileSnap.data() as ArtistProfile;
          setProfile(prev => ({
            ...prev,
            ...remoteProfile,
            policies: {
              ...prev.policies,
              ...(remoteProfile.policies || {}),
            },
          }));
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, 'settings/artist');
      }

      try {
        // Fetch Images
        const imagesRef = collection(db, 'artist_images');
        const imagesSnap = await getDocs(query(imagesRef, orderBy('displayOrder', 'asc')));
        if (!imagesSnap.empty) {
          const loadedImages = imagesSnap.docs.map(doc => ({
            id: doc.id,
            ...doc.data(),
          })) as ArtistImage[];
          setImages(loadedImages);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'artist_images');
      }

      try {
        // Fetch Catalog
        await fetchCatalogData();
      } catch (err) {
        console.warn('Catalog fetch error:', err);
      }


      try {
        // Fetch Announcements
        const annRef = collection(db, 'artist_announcements');
        const annSnap = await getDocs(annRef);
        if (!annSnap.empty) {
          const loadedAnn = annSnap.docs.map(doc => ({
            id: doc.id,
            ...doc.data(),
          })) as ArtistAnnouncement[];
          setAnnouncements(loadedAnn);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'artist_announcements');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  useEffect(() => {
    setCatalog([]);
    let live = true;
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => { clearTimeout(timer); timer = setTimeout(() => { if (live) void fetchCatalogData(); }, 150); };
    const subscriptions = ['artist_catalog', 'albums'].flatMap(name => {
      const ref = collection(db, name);
      const queries = [query(ref, where('published', '==', true))];
      if (user) queries.push(query(ref, where('ownerUid', '==', user.uid)), query(ref, where('userId', '==', user.uid)));
      return queries.map(q => onSnapshot(q, refresh, e => console.error('Catalog sync failed:', e)));
    });
    return () => { live = false; clearTimeout(timer); subscriptions.forEach(off => off()); };
  }, [user?.uid]);
  const fetchCatalogData = async () => {
    const requestedUid = user?.uid;
    let loadedCatalog: MusicRelease[] = [];
    try {
      const catalogRef = collection(db, 'artist_catalog');
      const catalogSnap = await getVisibleDocuments('artist_catalog');
      if (!catalogSnap.empty) {
        loadedCatalog = catalogSnap.docs.map(doc => {
          const data = doc.data() as any;
          return {
            id: doc.id,
            ...data,
            audioUrl: resolveMediaUrl(data.audioUrl, 'audio', 'track'),
            videoUrl: resolveMediaUrl(data.videoUrl, 'video', 'track'),
            coverArtwork: resolveMediaUrl(data.coverArtwork, 'image', 'track'),
          };
        }) as MusicRelease[];
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'artist_catalog');
    }

    // Merge Movies
    try {
      const movies = await fetchMovies();
      const movieReleases: MusicRelease[] = movies.map(m => ({
        id: m.id,
        songTitle: m.title,
        title: m.title,
        album: 'GR Studios AI Cinema',
        releaseType: 'Promotional',
        releaseDate: m.releaseDate,
        genre: m.genre,
        musicStyle: 'Movie / Film',
        description: m.description || m.synopsis || '',
        lyricsStatus: 'Vocal / Beatbox',
        videoUrl: m.videoUrl,
        mediaType: 'video',
        coverArtwork: m.posterUrl,
        explicit: false,
        copyright: '© 2026 GR Studios AI',
        credits: m.director || m.creator || 'GR Studios AI',
        published: m.published === true || m.publicationStatus === 'published',
        ownerUid: m.ownerUid || m.userId || '',
        userId: m.userId || m.ownerUid || '',
        displayOrder: 1,
      }));
      loadedCatalog = [...loadedCatalog, ...movieReleases];
      console.log('DEBUG: Movies merged into catalog. Count:', movieReleases.length);
    } catch (err) {
      console.warn('Movies fetch error:', err);
    }
    
    // ... Rest of the function (albums merging)
    // Albums and Privacy Filtering
    try {
      const rawCatalogItems = [...loadedCatalog];
      const albumsRef = collection(db, 'albums');
      const albumsSnap = await getVisibleDocuments('albums');
      console.log('Albums found:', albumsSnap.size);
      
      const albumReleases: MusicRelease[] = [];
      if (!albumsSnap.empty) {
        albumsSnap.docs.forEach(docSnap => {
          const data = docSnap.data();
          const albumName = data.name || data.title || 'Untitled Album';
          
          const rawDbTracks = Array.isArray(data.tracks) ? data.tracks : (data.tracks ? Object.values(data.tracks) : []);
          const targetAlbumName = (data.name || data.title || '').trim().toLowerCase();
          const catalogTracksForAlbum = rawCatalogItems.filter(
            item => {
              const itemAlbum = (item.album || '').trim().toLowerCase();
              const match = (itemAlbum && targetAlbumName && itemAlbum === targetAlbumName) ||
                (item.id && item.id.startsWith(`${docSnap.id}-`));
              return match && (item.ownerUid || item.userId) === (data.ownerUid || data.userId || data.artistId);
            }
          );

          const combinedMap = new Map<number, any>();

          // 1. Add catalog tracks from artist_catalog
          catalogTracksForAlbum.forEach((ci, idx) => {
            const tNum = ci.trackNumber || idx + 1;
            const resolvedAudioUrl = resolveMediaUrl(ci.audioUrl, 'audio', 'album');
            const resolvedVideoUrl = resolveMediaUrl(ci.videoUrl, 'video', 'album');
            combinedMap.set(tNum, {
              id: ci.id,
              songTitle: ci.songTitle || `Track ${tNum}`,
              title: ci.songTitle || `Track ${tNum}`,
              trackNumber: tNum,
              audioUrl: resolvedAudioUrl,
              videoUrl: resolvedVideoUrl,
              soundCloudUrl: ci.soundCloudUrl || ci.streamingLinks?.soundcloud || '',
              genre: ci.genre || data.genre
            });
          });

          // 2. Add or override with DB album tracks from albums collection
          rawDbTracks.forEach((t: any, idx: number) => {
            const tNum = t.trackNumber || idx + 1;
            const existing = combinedMap.get(tNum) || {};
            const resolvedTitle = t.title || t.songTitle || existing.songTitle || `Track ${tNum}`;
            const resolvedAudioUrl = resolveMediaUrl(t.audioUrl || existing.audioUrl, 'audio', 'album');
            const resolvedVideoUrl = resolveMediaUrl(t.videoUrl || existing.videoUrl, 'video', 'album');

            combinedMap.set(tNum, {
              id: t.id || existing.id || `track-${docSnap.id}-${tNum}`,
              songTitle: resolvedTitle,
              title: resolvedTitle,
              trackNumber: tNum,
              audioUrl: resolvedAudioUrl,
              videoUrl: resolvedVideoUrl,
              soundCloudUrl: t.soundCloudUrl || existing.soundCloudUrl || '',
              genre: t.genre || existing.genre || data.genre
            });
          });

          let albumTracks = Array.from(combinedMap.values()).sort((a, b) => a.trackNumber - b.trackNumber);

          // If still empty but album has an audioUrl or single track info
          if (albumTracks.length === 0 && (data.audioUrl || data.songTitle || data.name)) {
            const resolvedAudioUrl = resolveMediaUrl(data.audioUrl, 'audio', 'album');
            const resolvedVideoUrl = resolveMediaUrl(data.videoUrl, 'video', 'album');
            albumTracks = [{
              id: `track-${docSnap.id}-1`,
              songTitle: data.songTitle || albumName,
              title: data.songTitle || albumName,
              trackNumber: 1,
              audioUrl: resolvedAudioUrl,
              videoUrl: resolvedVideoUrl,
              soundCloudUrl: data.soundCloudUrl || '',
              genre: data.genre || 'Electronic'
            }];
          }

          albumReleases.push({
            id: `album-db-${docSnap.id}`,
            ownerUid: data.ownerUid || data.userId || data.artistId,
            userId: data.userId || data.ownerUid || data.artistId,
            songTitle: albumName,
            album: albumName,
            releaseType: 'Album' as MusicRelease['releaseType'],
            releaseDate: data.releaseDate || '2026',
            genre: data.genre || 'Electronic',
            musicStyle: 'Master Release',
            description: data.description || '',
            lyricsStatus: 'Available' as MusicRelease['lyricsStatus'],
            coverArtwork: resolveMediaUrl(data.imageUrl || data.coverUrl || '', 'image', 'album') || '',
            soundcloudAlbumUrl: data.soundCloudUrl || '',
            streamingLinks: { soundcloud: data.soundCloudUrl || '' },
            explicit: false,
            copyright: data.copyright || '© 2026 GR Studios AI / ZPHRIS',
            credits: data.artistName || data.artist || data.credits || '',
            published: data.published !== false,
            displayOrder: 100,
            tracks: albumTracks
          });
        });
      }

      // Keep all items, filter by privacy only (authoritative owner can always see their own private content)
      loadedCatalog = rawCatalogItems.filter(item => {
        const isOwner = Boolean(user && (item.ownerUid === user.uid || item.userId === user.uid));
        const isPublic = item.published !== false;
        return isPublic || isOwner;
      });

      // Add album releases
      albumReleases.forEach(ar => {
        const isOwner = Boolean(user && (ar.ownerUid === user.uid || ar.userId === user.uid));
        const isPublic = ar.published !== false;
        if (isPublic || isOwner) {
          loadedCatalog.push(ar);
        }
      });

      if (activeUserUid.current === requestedUid) setCatalog(loadedCatalog);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'albums');
    }
  };

  const refreshCatalog = async () => {
    await fetchCatalogData();
  };

  const featuredImage =
    images.find(img => img.id === profile.featuredImageId) ||
    images.find(img => img.featured) ||
    images[0];

  const saveProfile = async (newProfile: ArtistProfile) => {
    setProfile(newProfile);
    try {
      const profileRef = doc(db, 'settings', 'artist');
      await setDoc(profileRef, {
        ...newProfile,
        updatedAt: serverTimestamp(),
        updatedBy: user?.uid || 'admin',
      });

      if (user?.uid) {
        const userDocRef = doc(db, 'users', user.uid);
        try {
          await setDoc(userDocRef, {
            displayName: newProfile.artistName || newProfile.artistBrand || 'ZPHRIS',
            photoURL: newProfile.photoUrl || '',
            photoUrl: newProfile.photoUrl || '',
            coverUrl: newProfile.coverUrl || '',
            coverURL: newProfile.coverUrl || '',
            updatedAt: new Date().toISOString()
          }, { merge: true });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
        }
      }

      // Notify global app state for real-time header synchronization
      try {
        window.dispatchEvent(new CustomEvent('grstudios:profile_updated', {
          detail: {
            photoURL: newProfile.photoUrl,
            photoUrl: newProfile.photoUrl,
            coverUrl: newProfile.coverUrl,
            displayName: newProfile.artistName || newProfile.artistBrand
          }
        }));
      } catch {}

      // Notify Android synchronization infrastructure
      emitSyncChangeEvent('artist.updated', 'settings_artist', {
        artistName: newProfile.artistName,
        artistBrand: newProfile.artistBrand,
        photoUrl: newProfile.photoUrl,
        coverUrl: newProfile.coverUrl,
        label: newProfile.label,
        location: newProfile.location,
        website: newProfile.website,
        shortDescription: newProfile.shortDescription,
      });
      emitSyncChangeEvent('catalog.updated', 'settings_artist', {
        action: 'artist_profile_updated',
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'settings/artist');
    }
  };

  const saveImage = async (image: ArtistImage) => {
    setImages(prev => {
      const exists = prev.some(item => item.id === image.id);
      if (exists) {
        return prev.map(item => (item.id === image.id ? image : item));
      }
      return [...prev, image];
    });

    try {
      const imgRef = doc(db, 'artist_images', image.id);
      await setDoc(imgRef, image);
      emitSyncChangeEvent('artwork.updated', image.id, {
        id: image.id,
        url: image.url,
        title: image.title,
        category: image.category,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `artist_images/${image.id}`);
    }
  };

  const deleteImage = async (id: string) => {
    setImages(prev => prev.filter(img => img.id !== id));
    try {
      await deleteDoc(doc(db, 'artist_images', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `artist_images/${id}`);
    }
  };

  const setFeaturedImage = async (id: string) => {
    setImages(prev =>
      prev.map(img => ({
        ...img,
        featured: img.id === id,
      }))
    );
    const updatedProfile = { ...profile, featuredImageId: id };
    await saveProfile(updatedProfile);
  };

  const reorderImages = async (newImages: ArtistImage[]) => {
    const ordered = newImages.map((img, idx) => ({ ...img, displayOrder: idx + 1 }));
    setImages(ordered);
    for (const img of ordered) {
      try {
        await setDoc(doc(db, 'artist_images', img.id), img);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `artist_images/${img.id}`);
      }
    }
  };

  const saveCatalogItem = async (item: MusicRelease) => {
    let previousItem: MusicRelease | undefined;
    const itemWithOwnership: MusicRelease = {
      ...item,
      ownerUid: item.ownerUid || user?.uid,
      userId: item.userId || user?.uid,
    };

    setCatalog(prev => {
      previousItem = prev.find(c => c.id === item.id);
      const exists = prev.some(c => c.id === item.id);
      if (exists) {
        return prev.map(c => (c.id === item.id ? itemWithOwnership : c));
      }
      return [...prev, itemWithOwnership];
    });

    try {
      await setDoc(doc(db, 'artist_catalog', item.id), {
        ...itemWithOwnership,
        updatedAt: serverTimestamp(),
      });
      emitSyncChangeEvent('track.updated', item.id, {
        trackId: item.id,
        songTitle: item.songTitle,
        album: item.album,
        genre: item.genre,
        audioUrl: item.audioUrl,
        coverArtwork: item.coverArtwork,
        lyricsStatus: item.lyricsStatus,
        explicit: item.explicit,
      });
      emitSyncChangeEvent('catalog.updated', item.id, {
        trackId: item.id,
        action: 'track_saved',
      });
    } catch (err) {
      // Roll back optimistic catalog state on write failure
      setCatalog(prev => {
        if (previousItem) {
          return prev.map(c => (c.id === item.id ? previousItem! : c));
        }
        return prev.filter(c => c.id !== item.id);
      });
      handleFirestoreError(err, OperationType.WRITE, `artist_catalog/${item.id}`);
      throw err;
    }
  };

  const deleteCatalogItem = async (id: string, bucket?: string, objectKey?: string) => {
    let cleanId = id;
    let isAlbum = false;
    if (cleanId.startsWith('album-db-')) {
      cleanId = cleanId.replace('album-db-', '');
      isAlbum = true;
    } else if (cleanId.startsWith('album-')) {
      isAlbum = true;
    }

    try {
      if (isAlbum) {
        await deleteAlbum(cleanId, bucket, objectKey);
      } else {
        await deleteTrack(cleanId, bucket, objectKey);
      }

      // Verified deletion succeeded: update React state and cache
      setCatalog(prev => {
        const next = prev.filter(c => c.id !== id && c.id !== cleanId && c.id !== `album-db-${cleanId}`);
        try {
          localStorage.setItem(LOCAL_STORAGE_KEYS.CATALOG, JSON.stringify(next));
        } catch {}
        return next;
      });

      emitSyncChangeEvent('track.deleted', id, { trackId: id });
      emitSyncChangeEvent('catalog.updated', id, { trackId: id, action: 'track_deleted' });
    } catch (err) {
      console.error(`[deleteCatalogItem] Deletion failed for ${id}:`, err);
      // Keep item visible in state and rethrow so error is reported
      throw err;
    }
  };

  const reorderCatalog = async (items: MusicRelease[]) => {
    const batch = writeBatch(db);
    const order = new Map(items.map((item, index) => [item.id, index + 1]));
    for (const [id, displayOrder] of order) {
      batch.update(doc(db, 'artist_catalog', id), { displayOrder });
    }
    await batch.commit();
    setCatalog(previous => previous.map(item => order.has(item.id)
      ? { ...item, displayOrder: order.get(item.id)! }
      : item));
  };

  const saveAlbum = async (album: AlbumRecord) => {
    console.log('Saving album with ownership:', album);
    const albumWithOwnership: AlbumRecord = {
      ...album,
      ownerUid: album.ownerUid || user?.uid,
      userId: album.userId || user?.uid,
      artistId: album.artistId || user?.uid || 'zphris',
    };
    try {
      await setDoc(doc(db, 'albums', album.id), {
        ...albumWithOwnership,
        updatedAt: serverTimestamp(),
      });
      console.log('Album saved, refreshing catalog...');
      await fetchCatalogData(); // Refresh the catalog
      console.log('Catalog refreshed.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `albums/${album.id}`);
      throw err;
    }
  };

  const saveAnnouncement = async (announcement: ArtistAnnouncement) => {
    setAnnouncements(prev => {
      const exists = prev.some(a => a.id === announcement.id);
      if (exists) {
        return prev.map(a => (a.id === announcement.id ? announcement : a));
      }
      return [announcement, ...prev];
    });

    try {
      await setDoc(doc(db, 'artist_announcements', announcement.id), announcement);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `artist_announcements/${announcement.id}`);
    }
  };

  const deleteAnnouncement = async (id: string) => {
    setAnnouncements(prev => prev.filter(a => a.id !== id));
    try {
      await deleteDoc(doc(db, 'artist_announcements', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `artist_announcements/${id}`);
    }
  };

  const resetToDefaults = async () => {
    setProfile(INITIAL_ARTIST_PROFILE);
    setImages(INITIAL_ARTIST_IMAGES);
    setCatalog(INITIAL_MUSIC_CATALOG);
    setAnnouncements(INITIAL_ANNOUNCEMENTS);
    try {
      await setDoc(doc(db, 'settings', 'artist'), {
        ...INITIAL_ARTIST_PROFILE,
        updatedAt: serverTimestamp(),
      });
      for (const img of INITIAL_ARTIST_IMAGES) {
        await setDoc(doc(db, 'artist_images', img.id), img);
      }
      for (const item of INITIAL_MUSIC_CATALOG) {
        await setDoc(doc(db, 'artist_catalog', item.id), item);
      }
      for (const ann of INITIAL_ANNOUNCEMENTS) {
        await setDoc(doc(db, 'artist_announcements', ann.id), ann);
      }
    } catch (err) {
      console.error('Error resetting to defaults:', err);
    }
  };

  return (
    <ArtistContext.Provider
      value={{
        profile,
        images,
        catalog,
        announcements,
        loading,
        featuredImage,
        saveProfile,
        saveImage,
        deleteImage,
        setFeaturedImage,
        reorderImages,
        saveCatalogItem,
        deleteCatalogItem,
        reorderCatalog,
        saveAlbum,
        saveAnnouncement,
        deleteAnnouncement,
        resetToDefaults,
        refreshCatalog,
      }}
    >
      {children}
    </ArtistContext.Provider>
  );
};

export const useArtist = () => {
  const context = useContext(ArtistContext);
  if (!context) {
    throw new Error('useArtist must be used within an ArtistProvider');
  }
  return context;
};
