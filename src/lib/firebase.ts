import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseApiKey = import.meta.env.VITE_FIREBASE_API_KEY?.trim();
const firebaseProjectId = import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim();
const firebaseAuthDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim();
const firestoreDatabaseId = import.meta.env.VITE_FIRESTORE_DATABASE_ID?.trim();

if (!firebaseApiKey || !firebaseProjectId) {
  throw new Error('VITE_FIREBASE_API_KEY and VITE_FIREBASE_PROJECT_ID must be configured for Music.');
}

const app = initializeApp({
  apiKey: firebaseApiKey,
  authDomain: firebaseAuthDomain || `${firebaseProjectId}.firebaseapp.com`,
  projectId: firebaseProjectId,
});
export const db = firestoreDatabaseId ? getFirestore(app, firestoreDatabaseId) : getFirestore(app);
export const auth = getAuth();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map((provider) => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || [],
    },
    operationType,
    path,
  };

  const jsonError = JSON.stringify(errInfo);
  console.error('Firestore Error: ', jsonError);

  if (errInfo.error.includes('insufficient permissions')) {
    throw new Error(jsonError);
  }

  throw error;
}
