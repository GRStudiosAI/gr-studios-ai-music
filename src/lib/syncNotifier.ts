import { apiFetch } from "../../../packages/api-client/index.mjs";
import { auth } from './firebase';

/**
 * Client-side helper to notify the server-side Webhook Dispatcher
 * after authoritative changes succeed on the website.
 */
export async function emitSyncChangeEvent(
  eventType: string,
  recordId: string,
  data: Record<string, any>
): Promise<void> {
  try {
    const currentUser = auth.currentUser;
    if (!currentUser) return;

    const idToken = await currentUser.getIdToken();
    const res = await apiFetch('/api/sync/events/emit', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        eventType,
        recordId,
        data,
      }),
    });

    if (!res.ok) {
      console.warn(`[SyncNotifier] Server responded with status ${res.status}`);
    }
  } catch (err) {
    // Non-fatal error; logs for monitoring
    console.warn('[SyncNotifier] Background notification notice:', err);
  }
}
