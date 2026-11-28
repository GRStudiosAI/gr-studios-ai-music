import { apiFetch } from "../../../packages/api-client/index.mjs";
import type { User } from 'firebase/auth';

export interface ListeningProgress {
  trackId: string;
  sessionId: string;
  positionMs: number;
  durationMs: number;
  playedMs: number;
  startPositionMs: number;
  platform: 'web_desktop' | 'web_android' | 'android';
  clientUpdatedAt: number;
}

export interface ListeningState extends ListeningProgress {
  uid?: string;
  completed: boolean;
  lastPlayedAt: number;
  serverUpdatedAt: number;
}

const OUTBOX_PREFIX = 'grstudios_listening_outbox_v1:';
const stateUrl = '/api/music/listening/state';
const progressUrl = '/api/music/listening/progress';

function outboxKey(uid: string) {
  return `${OUTBOX_PREFIX}${uid}`;
}

function readOutbox(uid: string): ListeningProgress[] {
  try {
    const raw = localStorage.getItem(outboxKey(uid));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeOutbox(uid: string, items: ListeningProgress[]) {
  try {
    localStorage.setItem(outboxKey(uid), JSON.stringify(items.slice(-50)));
  } catch {
    // Private browsing or storage pressure must not interrupt playback.
  }
}

async function request(user: User, url: string, init: RequestInit = {}) {
  const token = await user.getIdToken();
  return apiFetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...init.headers,
    },
  });
}

export async function getListeningState(user: User): Promise<{ state: ListeningState | null; history: ListeningState[]; tracks: ListeningState[] }> {
  const response = await request(user, stateUrl);
  if (!response.ok) throw new Error(`Listening state request failed (${response.status})`);
  const payload = await response.json();
  return {
    state: payload.state || null,
    history: Array.isArray(payload.history) ? payload.history : [],
    tracks: Array.isArray(payload.tracks) ? payload.tracks : [],
  };
}

export async function saveListeningProgress(user: User, progress: ListeningProgress): Promise<boolean> {
  const outbox = readOutbox(user.uid);
  // One latest checkpoint per session bounds offline storage and deduplicates retries.
  const next = [...outbox.filter(item => item.sessionId !== progress.sessionId), progress];
  writeOutbox(user.uid, next);
  return flushListeningOutbox(user);
}

export async function flushListeningOutbox(user: User): Promise<boolean> {
  const outbox = readOutbox(user.uid);
  if (!outbox.length || !navigator.onLine) return outbox.length === 0;
  const remaining: ListeningProgress[] = [];
  for (const progress of outbox) {
    try {
      const response = await request(user, progressUrl, {
        method: 'POST',
        body: JSON.stringify(progress),
        keepalive: document.visibilityState === 'hidden',
      });
      if (!response.ok) {
        // Keep transient server failures for retry; discard permanent bad payloads.
        if (response.status >= 500 || response.status === 401 || response.status === 429) remaining.push(progress);
      }
    } catch {
      remaining.push(progress);
    }
  }
  writeOutbox(user.uid, remaining);
  return remaining.length === 0;
}

export function listeningPlatform(): ListeningProgress['platform'] {
  return /Android/i.test(navigator.userAgent) ? 'web_android' : 'web_desktop';
}
