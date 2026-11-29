import { memberApi } from './memberApi';
import { useEffect, useState } from 'react';
import { collection, deleteDoc, doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';
import { db } from './firebase';
import type { MusicRelease } from '../types/artist';
export function useSavedTracks(catalog: MusicRelease[]) {
  const { user } = useAuth();
  const [saved, setSaved] = useState<{ uid: string; ids: string[] } | null>(null);
  useEffect(() => {
    setSaved(null);
    if (!user) return;
    let live = true;
    const off = onSnapshot(collection(db, 'users', user.uid, 'library'), snap => {
      if (live) setSaved({ uid: user.uid, ids: snap.docs.map(d => d.id) });
    }, e => console.error('Library sync failed:', e));
    return () => { live = false; off(); };
  }, [user?.uid]);
  const ids = saved?.uid === user?.uid ? saved?.ids || [] : [];
  async function toggle(trackId: string) {
    if (!user) return;
    await memberApi('library', { trackId, save: !ids.includes(trackId) });
  }
  return { likedTrackIds: ids, toggleLikeTrack: (id: string) => { void toggle(id).catch(e => console.error('Could not save track:', e)); } };
}
