import { SyncEvent, SyncStatusSummary } from './types';

// In-memory ring buffer for immediate queries, local caching, and fallback when offline
const inMemoryEvents = new Map<string, SyncEvent>();
const MAX_IN_MEMORY_EVENTS = 250;

let firestoreDb: any = null;

export function initOutboxFirestore(dbInstance: any) {
  firestoreDb = dbInstance;
}

/**
 * Saves a new synchronization event into the durable outbox.
 */
export async function saveEventToOutbox(event: SyncEvent): Promise<SyncEvent> {
  const preparedEvent: SyncEvent = {
    ...event,
    deliveryStatus: event.deliveryStatus || 'pending',
    retryCount: event.retryCount || 0,
    timestamp: event.timestamp || new Date().toISOString(),
  };

  // 1. In-memory update
  inMemoryEvents.set(preparedEvent.eventId, preparedEvent);
  if (inMemoryEvents.size > MAX_IN_MEMORY_EVENTS) {
    const oldestKey = inMemoryEvents.keys().next().value;
    if (oldestKey) inMemoryEvents.delete(oldestKey);
  }

  // 2. Persist to Firestore if database is available
  if (firestoreDb) {
    try {
      const docData: Record<string, any> = {
        eventId: preparedEvent.eventId,
        eventType: preparedEvent.eventType,
        recordId: preparedEvent.recordId,
        schemaVersion: preparedEvent.schemaVersion || '1.0',
        timestamp: preparedEvent.timestamp,
        origin: preparedEvent.origin || 'website',
        deliveryStatus: preparedEvent.deliveryStatus,
        retryCount: preparedEvent.retryCount,
        createdAt: new Date().toISOString(),
      };
      if (preparedEvent.data !== undefined && preparedEvent.data !== null) docData.data = preparedEvent.data;
      if (typeof preparedEvent.lastError === 'string') docData.lastError = preparedEvent.lastError;
      if (typeof preparedEvent.responseStatus === 'number' && !isNaN(preparedEvent.responseStatus)) docData.responseStatus = preparedEvent.responseStatus;

      await firestoreDb.collection('sync_events').doc(preparedEvent.eventId).set(docData, { merge: true });
    } catch (dbErr: any) {
      if (dbErr?.code !== 7 && !dbErr?.message?.includes('PERMISSION_DENIED')) {
        console.warn(`[Outbox] Firestore persist notice for ${preparedEvent.eventId}:`, dbErr?.message);
      }
    }
  }

  return preparedEvent;
}

/**
 * Updates delivery status and error/retry metadata for an event.
 */
export async function updateEventStatus(
  eventId: string,
  status: 'pending' | 'delivered' | 'failed' | 'skipped',
  details?: { error?: string; responseStatus?: number; incrementRetry?: boolean }
): Promise<void> {
  const existing = inMemoryEvents.get(eventId);
  const now = new Date().toISOString();

  const retryCount = (existing?.retryCount || 0) + (details?.incrementRetry ? 1 : 0);

  const updated: Record<string, any> = {
    deliveryStatus: status,
    lastAttemptAt: now,
    retryCount,
  };

  if (typeof details?.error === 'string') {
    updated.lastError = details.error;
  }
  if (typeof details?.responseStatus === 'number' && !isNaN(details.responseStatus)) {
    updated.responseStatus = details.responseStatus;
  }

  if (existing) {
    inMemoryEvents.set(eventId, { ...existing, ...updated } as SyncEvent);
  }

  if (firestoreDb) {
    try {
      await firestoreDb.collection('sync_events').doc(eventId).set(updated, { merge: true });
    } catch (dbErr: any) {
      if (dbErr?.code !== 7 && !dbErr?.message?.includes('PERMISSION_DENIED')) {
        console.warn(`[Outbox] Firestore status update notice for ${eventId}:`, dbErr?.message);
      }
    }
  }
}

/**
 * Returns events matching the query cursor (since date) for delta sync.
 */
export async function getEventsSince(sinceIso?: string, limit: number = 50): Promise<SyncEvent[]> {
  const cutoffTime = sinceIso ? new Date(sinceIso).getTime() : 0;

  // Try Firestore first if available
  if (firestoreDb) {
    try {
      let q = firestoreDb.collection('sync_events').orderBy('timestamp', 'desc').limit(limit);
      if (sinceIso) {
        q = firestoreDb
          .collection('sync_events')
          .where('timestamp', '>', sinceIso)
          .orderBy('timestamp', 'asc')
          .limit(limit);
      }
      const snap = await q.get();
      if (!snap.empty) {
        const events = snap.docs.map((d: any) => d.data() as SyncEvent);
        // Also sync into in-memory map
        events.forEach((ev: SyncEvent) => inMemoryEvents.set(ev.eventId, ev));
        return events;
      }
    } catch (dbErr: any) {
      console.warn('[Outbox] Firestore query notice, falling back to memory:', dbErr?.message);
    }
  }

  // Memory fallback
  const list = Array.from(inMemoryEvents.values())
    .filter((e) => {
      if (!cutoffTime) return true;
      const t = new Date(e.timestamp).getTime();
      return !isNaN(t) && t > cutoffTime;
    })
    .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
    .slice(0, limit);

  return list;
}

/**
 * Returns recent events in descending chronological order.
 */
export async function getRecentEvents(limit: number = 30): Promise<SyncEvent[]> {
  if (firestoreDb) {
    try {
      const snap = await firestoreDb
        .collection('sync_events')
        .orderBy('timestamp', 'desc')
        .limit(limit)
        .get();
      if (!snap.empty) {
        return snap.docs.map((d: any) => d.data() as SyncEvent);
      }
    } catch (_) {}
  }

  return Array.from(inMemoryEvents.values())
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, limit);
}

/**
 * Returns pending or failed events that are eligible for retry.
 */
export async function getPendingRetryEvents(maxRetries: number = 5, limit: number = 25): Promise<SyncEvent[]> {
  if (firestoreDb) {
    try {
      const snap = await firestoreDb
        .collection('sync_events')
        .where('deliveryStatus', 'in', ['pending', 'failed'])
        .where('retryCount', '<', maxRetries)
        .limit(limit)
        .get();
      if (!snap.empty) {
        return snap.docs.map((d: any) => d.data() as SyncEvent);
      }
    } catch (_) {}
  }

  return Array.from(inMemoryEvents.values())
    .filter((e) => (e.deliveryStatus === 'pending' || e.deliveryStatus === 'failed') && (e.retryCount || 0) < maxRetries)
    .slice(0, limit);
}

/**
 * Computes status summary for administrative dashboard and health monitoring.
 */
export async function getOutboxStatusSummary(
  configuredUrl: string,
  hasSecret: boolean,
  enabled: boolean
): Promise<SyncStatusSummary> {
  const recent = await getRecentEvents(20);
  const allInMemory = Array.from(inMemoryEvents.values());

  let pendingCount = allInMemory.filter((e) => e.deliveryStatus === 'pending').length;
  let deliveredCount = allInMemory.filter((e) => e.deliveryStatus === 'delivered').length;
  let failedCount = allInMemory.filter((e) => e.deliveryStatus === 'failed').length;

  let lastDeliveredAt: string | undefined;
  let lastFailedAt: string | undefined;

  for (const ev of recent) {
    if (!lastDeliveredAt && ev.deliveryStatus === 'delivered') {
      lastDeliveredAt = ev.lastAttemptAt || ev.timestamp;
    }
    if (!lastFailedAt && ev.deliveryStatus === 'failed') {
      lastFailedAt = ev.lastAttemptAt || ev.timestamp;
    }
  }

  return {
    configured: Boolean(configuredUrl && configuredUrl.startsWith('http')),
    webhookUrl: configuredUrl ? configuredUrl.replace(/:[^:@]+@/, ':***@') : '',
    hasSecret,
    enabled,
    totalEvents: allInMemory.length,
    pendingCount,
    deliveredCount,
    failedCount,
    recentEvents: recent,
    lastDeliveredAt,
    lastFailedAt,
  };
}
