import { memberApi } from '../lib/memberApi';
import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { doc, getDoc, setDoc, onSnapshot, collection, query, where, getDocs, writeBatch } from 'firebase/firestore';
import { updateProfile as updateAuthProfile } from 'firebase/auth';
import { db } from '../lib/firebase';
import { useAuth } from './AuthContext';

export interface UserProfile {
  uid: string;
  displayName: string;
  username: string; // @handle or username
  photoURL: string;
  bio?: string;
  about?: string;
  coverUrl?: string;
  websiteUrl?: string;
    profileSlug?: string;
  updatedAt?: string;
  badge?: string;
}

interface UserProfileContextType {
  profiles: Record<string, UserProfile>;
  getProfile: (uid: string) => UserProfile | null;
  resolveAuthor: (
    uid: string,
    fallbackName?: string,
    fallbackUsername?: string,
    fallbackAvatar?: string
  ) => {
    displayName: string;
    username: string;
    photoURL: string;
  };
  fetchProfile: (uid: string) => Promise<UserProfile | null>;
  fetchProfilesBatch: (uids: string[]) => Promise<void>;
  updateProfile: (data: {
    displayName?: string;
    username?: string;
    bio?: string;
    about?: string;
    photoURL?: string;
    coverUrl?: string;
    websiteUrl?: string;
    profileSlug?: string;
  }) => Promise<void>;
  refreshProfile: (uid: string) => Promise<UserProfile | null>;
}

const UserProfileContext = createContext<UserProfileContextType | undefined>(undefined);

const DEFAULT_BANNER = `${import.meta.env.BASE_URL}assets/zphris_studio_banner.jpg`;

function isValidMediaUrl(url?: string | null): url is string {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed === 'Cover banner' || trimmed === 'null' || trimmed === 'undefined' || trimmed === '[object Object]') {
    return false;
  }
  return true;
}

export function UserProfileProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [profiles, setProfiles] = useState<Record<string, UserProfile>>({});

  // Real-time listener on current authenticated user's profile
  useEffect(() => {
    if (!user) { setProfiles({}); return; }

    const isLegacy = user.email?.toLowerCase().trim() === 'batmanbeyond349@gmail.com';
    const userDocRef = doc(db, 'users', user.uid);

    let cachedArtistPhoto = '';
    let cachedArtistCover = '';

    // Non-blocking query to merge saved artist profile settings if existing
    getDoc(doc(db, 'settings', 'artist')).then((artistSnap) => {
      if (artistSnap.exists() && (artistSnap.data().ownerUid === user.uid || (isLegacy && user.emailVerified))) {
        const aData = artistSnap.data();
        cachedArtistPhoto = aData.photoUrl || aData.photoURL || '';
        cachedArtistCover = aData.coverUrl || aData.coverURL || '';
        if (isValidMediaUrl(cachedArtistPhoto) || isValidMediaUrl(cachedArtistCover)) {
          setProfiles((prev) => {
            const current = prev[user.uid];
            const updatedPhoto = (current && isValidMediaUrl(current.photoURL)) ? current.photoURL : (isValidMediaUrl(cachedArtistPhoto) ? cachedArtistPhoto : (isValidMediaUrl(user.photoURL) ? user.photoURL : ''));
            const updatedCover = (current && isValidMediaUrl(current.coverUrl)) ? current.coverUrl : (isValidMediaUrl(cachedArtistCover) ? cachedArtistCover : DEFAULT_BANNER);
            
            return {
              ...prev,
              [user.uid]: {
                uid: user.uid,
                displayName: current?.displayName || (isLegacy ? 'ZPHRIS' : (user.displayName || 'GR Studios Member')),
                username: current?.username || (user.email ? `@${user.email.split('@')[0]}` : '@member'),
                photoURL: updatedPhoto,
                coverUrl: updatedCover,
                bio: current?.bio || '',
                about: current?.about || '',
                websiteUrl: current?.websiteUrl || '',
                updatedAt: current?.updatedAt || '',
              },
            };
          });
        }
      }
    }).catch(() => {});

    // Synchronize custom profile update events
    const handleProfileUpdated = (e: any) => {
      if (!user) return;
      const detail = e.detail;
      if (detail) {
        const photo = detail.photoURL ?? detail.photoUrl;
        const cover = detail.coverUrl ?? detail.coverURL;
        const name = detail.displayName || detail.artistName;
        if (photo !== undefined || cover !== undefined || name) {
          setProfiles((prev) => {
            const existing = prev[user.uid] || {
              uid: user.uid,
              displayName: user.displayName || 'GR Studios Member',
              username: user.email ? `@${user.email.split('@')[0]}` : '@member',
              photoURL: '',
              coverUrl: DEFAULT_BANNER,
            };
            return {
              ...prev,
              [user.uid]: {
                ...existing,
                ...(photo !== undefined ? { photoURL: photo } : {}),
                ...(cover !== undefined ? { coverUrl: cover } : {}),
                ...(name ? { displayName: name } : {}),
              },
            };
          });
        }
      }
    };

    window.addEventListener('grstudios:profile_updated', handleProfileUpdated);

    const unsub = onSnapshot(
      userDocRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          const docPhoto = data.photoURL ?? data.photoUrl ?? data.photo_url ?? data.avatarUrl;
          const docCover = data.coverUrl ?? data.coverURL ?? data.profileBannerUrl ?? data.bannerUrl;

          const pUrl = docPhoto === '' ? '' : isValidMediaUrl(docPhoto)
            ? docPhoto
            : (isValidMediaUrl(cachedArtistPhoto)
                ? cachedArtistPhoto
                : (isValidMediaUrl(user.photoURL)
                    ? user.photoURL
                    : ''));

          const cUrl = docCover === '' ? '' : isValidMediaUrl(docCover)
            ? docCover
            : (isValidMediaUrl(cachedArtistCover)
                ? cachedArtistCover
                : DEFAULT_BANNER);

          const loadedProfile: UserProfile = {
            uid: user.uid,
            displayName: data.displayName || user.displayName || 'GR Studios Member',
            username: data.username || (user.email ? `@${user.email.split('@')[0]}` : '@member'),
            photoURL: pUrl,
            bio: data.bio || '',
            about: data.aboutMe || data.about || '',
            coverUrl: cUrl,
            websiteUrl: data.websiteUrl || '',
            profileSlug: data.profileSlug || '',
            updatedAt: data.updatedAt || '',
          };

          setDoc(doc(db, 'public_profiles', user.uid), {
            uid: user.uid, displayName: loadedProfile.displayName,
            username: loadedProfile.username, photoURL: loadedProfile.photoURL,
            bio: loadedProfile.bio || '', about: loadedProfile.about || '', coverUrl: loadedProfile.coverUrl || '', websiteUrl: loadedProfile.websiteUrl || '',
            updatedAt: data.updatedAt || '',
          }, { merge: true }).catch(console.error);

          // Sync missing fields back to users/{uid}
          if (data.photoURL !== pUrl || data.photoUrl !== pUrl || data.coverUrl !== cUrl || data.coverURL !== cUrl) {
            setDoc(userDocRef, {
              photoURL: pUrl,
              photoUrl: pUrl,
              coverUrl: cUrl,
              coverURL: cUrl,
              displayName: loadedProfile.displayName,
              username: loadedProfile.username,
            }, { merge: true }).catch(() => {});
          }

          setProfiles((prev) => ({
            ...prev,
            [user.uid]: loadedProfile,
          }));
        } else {
          const pUrl = isValidMediaUrl(cachedArtistPhoto)
            ? cachedArtistPhoto
            : (isValidMediaUrl(user.photoURL)
                ? user.photoURL
                : '');

          const cUrl = isValidMediaUrl(cachedArtistCover)
            ? cachedArtistCover
            : DEFAULT_BANNER;

          const initialProfile: UserProfile = {
            uid: user.uid,
            displayName: user.displayName || 'GR Studios Member',
            username: user.email ? `@${user.email.split('@')[0]}` : '@member',
            photoURL: pUrl,
            coverUrl: cUrl,
          };

          setDoc(userDocRef, {
            uid: user.uid,
            email: user.email,
            displayName: initialProfile.displayName,
            username: initialProfile.username,
            photoURL: pUrl,
            photoUrl: pUrl,
            coverUrl: cUrl,
            coverURL: cUrl,
            createdAt: new Date().toISOString(),
          }, { merge: true }).catch(() => {});

          setProfiles((prev) => ({
            ...prev,
            [user.uid]: initialProfile,
          }));
        }
      },
      (err) => {
        console.error('Error in user profile onSnapshot:', err);
      }
    );

    return () => {
      unsub();
      window.removeEventListener('grstudios:profile_updated', handleProfileUpdated);
    };
  }, [user]);

  useEffect(() => {
    return onSnapshot(collection(db, 'public_profiles'), snapshot => {
      setProfiles(previous => {
        const next = { ...previous };
        for (const item of snapshot.docs) {
          if (item.id === user?.uid) continue;
          const data = item.data();
          next[item.id] = { ...next[item.id], uid: item.id, displayName: data.displayName || 'Member', username: data.username || '', photoURL: data.photoURL || '', badge: data.badge || '', updatedAt: data.updatedAt || '' };
        }
        return next;
      });
    }, error => console.error('Profile directory sync failed:', error));
  }, [user?.uid]);

  // Fetch a single profile by UID with in-memory caching
  const fetchProfile = useCallback(async (uid: string): Promise<UserProfile | null> => {
    if (!uid) return null;

    try {
      const snap = await getDoc(doc(db, 'public_profiles', uid));
      if (snap.exists()) {
        const data = snap.data();
        const docPhoto = data.photoURL ?? data.photoUrl ?? data.photo_url ?? data.avatarUrl;
        const docCover = data.coverUrl ?? data.coverURL ?? data.profileBannerUrl ?? data.bannerUrl;
        const profile: UserProfile = {
          uid,
          displayName: data.displayName || 'GR Studios Member',
          username: data.username || '@member',
          photoURL: isValidMediaUrl(docPhoto) ? docPhoto : '',
          bio: data.bio || '',
          about: data.aboutMe || data.about || '',
          coverUrl: isValidMediaUrl(docCover) ? docCover : DEFAULT_BANNER,
          websiteUrl: data.websiteUrl || '',
            profileSlug: data.profileSlug || '',
          updatedAt: data.updatedAt || '',
        };
        setProfiles((prev) => ({ ...prev, [uid]: profile }));
        return profile;
      }
    } catch (err) {
      console.error(`Error fetching profile for ${uid}:`, err);
    }
    return null;
  }, []);

  // Fetch multiple profiles in batch (ignoring UIDs already cached)
  const fetchProfilesBatch = useCallback(async (uids: string[]): Promise<void> => {
    const uniqueUids = Array.from(new Set(uids.filter(Boolean)));
    const missingUids = uniqueUids.filter((uid) => !profiles[uid]);

    if (missingUids.length === 0) return;

    try {
      const results = await Promise.all(
        missingUids.map(async (uid) => {
          const snap = await getDoc(doc(db, 'public_profiles', uid));
          if (snap.exists()) {
            const data = snap.data();
            const docPhoto = data.photoURL ?? data.photoUrl ?? data.photo_url ?? data.avatarUrl;
            const docCover = data.coverUrl ?? data.coverURL ?? data.profileBannerUrl ?? data.bannerUrl;
            return {
              uid,
              displayName: data.displayName || 'GR Studios Member',
              username: data.username || '@member',
              photoURL: isValidMediaUrl(docPhoto) ? docPhoto : '',
              bio: data.bio || '',
              about: data.aboutMe || data.about || '',
              coverUrl: isValidMediaUrl(docCover) ? docCover : DEFAULT_BANNER,
              websiteUrl: data.websiteUrl || '',
            profileSlug: data.profileSlug || '',
              updatedAt: data.updatedAt || '',
            } as UserProfile;
          }
          return null;
        })
      );

      const newProfilesMap: Record<string, UserProfile> = {};
      results.forEach((p) => {
        if (p) {
          newProfilesMap[p.uid] = p;
        }
      });

      if (Object.keys(newProfilesMap).length > 0) {
        setProfiles((prev) => ({ ...prev, ...newProfilesMap }));
      }
    } catch (err) {
      console.error('Error fetching profiles batch:', err);
    }
  }, [profiles]);

  const getProfile = useCallback(
    (uid: string): UserProfile | null => {
      return profiles[uid] || null;
    },
    [profiles]
  );

  // Synchronized resolver function for author metadata
  const resolveAuthor = useCallback(
    (
      uid: string,
      fallbackName?: string,
      fallbackUsername?: string,
      fallbackAvatar?: string
    ) => {
      const liveProfile = profiles[uid];

      const photoCandidate = liveProfile?.photoURL ?? (liveProfile as any)?.photoUrl ?? fallbackAvatar ?? (user?.uid === uid ? user?.photoURL : undefined);
      const resolvedPhoto = isValidMediaUrl(photoCandidate)
        ? photoCandidate!.trim()
        : '';

      return {
        displayName: liveProfile?.displayName || fallbackName || (user?.uid === uid && user?.displayName ? user.displayName : 'GR Studios Member'),
        username: liveProfile?.username || fallbackUsername || (user?.uid === uid && user?.email ? `@${user.email.split('@')[0]}` : '@member'),
        photoURL: resolvedPhoto,
      };
    },
    [profiles, user]
  );

  // Update profile and propagate across Firebase Auth, Firestore `users`, and `posts` collection
  const updateProfile = useCallback(
    async (data: {
      displayName?: string;
      username?: string;
      bio?: string;
      about?: string;
      photoURL?: string;
      coverUrl?: string;
      websiteUrl?: string;
    profileSlug?: string;
    }): Promise<void> => {
      if (!user) throw new Error('Must be authenticated to update profile.');

      const uid = user.uid;
      if(data.displayName !== undefined || data.username !== undefined || data.profileSlug !== undefined) {
        const previous=profiles[uid];
        const saved=await memberApi('profile',{displayName:data.displayName ?? previous?.displayName ?? user.displayName,username:data.username ?? previous?.username,profileSlug:data.profileSlug ?? previous?.profileSlug ?? (data.username ?? previous?.username ?? '').replace(/^@+/, '').toLowerCase()});
        data={...data,displayName:saved.displayName,username:saved.username,profileSlug:saved.profileSlug};
      }

      // Synchronous local state update for instant UI reactivity
      const nowStr = new Date().toISOString();
      setProfiles((prev) => ({
        ...prev,
        [uid]: {
          ...(prev[uid] || { uid, displayName: user.displayName || 'GR Studios Member', username: user.email ? `@${user.email.split('@')[0]}` : '@member', photoURL: '', coverUrl: DEFAULT_BANNER }),
          ...(data.displayName !== undefined ? { displayName: data.displayName } : {}),
          ...(data.username !== undefined ? { username: data.username } : {}),
          ...(data.bio !== undefined ? { bio: data.bio } : {}),
          ...(data.about !== undefined ? { about: data.about } : {}),
          ...(data.photoURL !== undefined ? { photoURL: data.photoURL } : {}),
          ...(data.coverUrl !== undefined ? { coverUrl: data.coverUrl } : {}),
          ...(data.websiteUrl !== undefined ? { websiteUrl: data.websiteUrl } : {}),
          ...(data.profileSlug !== undefined ? { profileSlug: data.profileSlug } : {}),
          updatedAt: nowStr,
        },
      }));

      // 1. Update Firebase Auth if displayName or photoURL changed
      const authUpdates: { displayName?: string; photoURL?: string | null } = {};
      if (data.displayName !== undefined && data.displayName.trim()) authUpdates.displayName = data.displayName.trim();
      if (data.photoURL === '') authUpdates.photoURL = null;
      else if (data.photoURL !== undefined && data.photoURL.trim()) {
        const absUrl = data.photoURL.startsWith('http')
          ? data.photoURL
          : (typeof window !== 'undefined' ? `${window.location.origin}${data.photoURL}` : '');
        if (absUrl && absUrl.startsWith('http')) {
          authUpdates.photoURL = absUrl;
        }
      }

      if (Object.keys(authUpdates).length > 0) {
        try {
          await updateAuthProfile(user, authUpdates);
        } catch (authErr) {
          console.warn('Firebase Auth updateProfile notice (non-fatal):', authErr);
        }
      }

      // 2. Prepare Firestore document payload
      const userDocRef = doc(db, 'users', uid);
      const firestorePayload: Record<string, any> = {
        uid,
        email: user.email,
        updatedAt: nowStr,
      };

      if (data.displayName !== undefined) firestorePayload.displayName = data.displayName;
      if (data.username !== undefined) firestorePayload.username = data.username;
      if (data.bio !== undefined) firestorePayload.bio = data.bio;
      if (data.about !== undefined) {
        firestorePayload.about = data.about;
        firestorePayload.aboutMe = data.about;
      }
      if (data.photoURL !== undefined) {
        firestorePayload.photoURL = data.photoURL;
        firestorePayload.photoUrl = data.photoURL;
      }
      if (data.coverUrl !== undefined) {
        firestorePayload.coverUrl = data.coverUrl;
        firestorePayload.coverURL = data.coverUrl;
      }
      if (data.websiteUrl !== undefined) firestorePayload.websiteUrl = data.websiteUrl;


      // Save to Firestore `users/{uid}`
      await setDoc(userDocRef, firestorePayload, { merge: true });

      // Also sync to `settings/artist` document for artist/legacy owner
      const isLegacy = user.email?.toLowerCase().trim() === 'batmanbeyond349@gmail.com';
      if (isLegacy || (user as any).isArtistPro || (user as any).isAdmin) {
        const artistSync: Record<string, any> = {};
        if (data.photoURL !== undefined) artistSync.photoUrl = data.photoURL;
        if (data.coverUrl !== undefined) artistSync.coverUrl = data.coverUrl;
        if (data.displayName !== undefined) artistSync.artistName = data.displayName;
        if (Object.keys(artistSync).length > 0) {
          setDoc(doc(db, 'settings', 'artist'), artistSync, { merge: true }).catch(() => {});
        }
      }

      // 3. Propagate updates to existing posts in Firestore `posts` collection
      const newDisplayName = data.displayName ?? profiles[uid]?.displayName ?? user.displayName ?? 'GR Studios Member';
      const newUsername = data.username ?? profiles[uid]?.username ?? (user.email ? `@${user.email.split('@')[0]}` : '@member');
      const newPhotoURL = data.photoURL ?? profiles[uid]?.photoURL ?? user.photoURL ?? '';

      try {
        const postsQuery = query(collection(db, 'posts'), where('uid', '==', uid));
        const postsSnap = await getDocs(postsQuery);

        if (!postsSnap.empty) {
          const batch = writeBatch(db);
          postsSnap.docs.forEach((docSnap) => {
            batch.update(docSnap.ref, {
              authorName: newDisplayName,
              authorUsername: newUsername,
              authorAvatar: newPhotoURL,
            });
          });
          await batch.commit();
        }
      } catch (err) {
        console.error('Error batch updating author metadata on posts:', err);
      }

      // 4. Update local state map immediately
      setProfiles((prev) => ({
        ...prev,
        [uid]: {
          ...prev[uid],
          uid,
          displayName: newDisplayName,
          username: newUsername,
          photoURL: newPhotoURL,
          bio: data.bio !== undefined ? data.bio : prev[uid]?.bio,
          about: data.about !== undefined ? data.about : prev[uid]?.about,
          coverUrl: data.coverUrl !== undefined ? data.coverUrl : prev[uid]?.coverUrl,
          websiteUrl: data.websiteUrl !== undefined ? data.websiteUrl : prev[uid]?.websiteUrl,
          updatedAt: nowStr,
        },
      }));
    },
    [user, profiles]
  );

  const refreshProfile = useCallback(async (uid: string) => {
    return fetchProfile(uid);
  }, [fetchProfile]);

  return (
    <UserProfileContext.Provider
      value={{
        profiles,
        getProfile,
        resolveAuthor,
        fetchProfile,
        fetchProfilesBatch,
        updateProfile,
        refreshProfile,
      }}
    >
      {children}
    </UserProfileContext.Provider>
  );
}

export function useUserProfile() {
  const context = useContext(UserProfileContext);
  if (context === undefined) {
    throw new Error('useUserProfile must be used within a UserProfileProvider');
  }
  return context;
}
