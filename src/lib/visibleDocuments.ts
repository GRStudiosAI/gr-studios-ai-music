import { collection, getDocs, query, where, type QueryDocumentSnapshot } from 'firebase/firestore';
import { auth, db } from './firebase';
export async function getVisibleDocuments(name: string) {
  const ref = collection(db, name);
  const filters = [where('published', '==', true)];
  if (name === 'playlists') filters.push(where('isPublic', '==', true));
  const uid = auth.currentUser?.uid;
  if (uid) filters.push(where('ownerUid', '==', uid), where('userId', '==', uid), where('artistId', '==', uid));
  const snapshots = await Promise.all(filters.map(filter => getDocs(query(ref, filter))));
  const docs: QueryDocumentSnapshot[] = [...new Map(snapshots.flatMap(s => s.docs).map(d => [d.id, d])).values()];
  return { docs, empty: docs.length === 0, size: docs.length };
}
