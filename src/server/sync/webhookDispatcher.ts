import { SyncEvent, SyncEventType, WebhookDeliveryResult } from './types';
import { generateWebhookSignature, generateEventId } from './cryptoUtils';
import { saveEventToOutbox, updateEventStatus, getPendingRetryEvents, getOutboxStatusSummary } from './eventOutbox';

// Configuration State
let configCache: {
  webhookUrl: string;
  webhookSecret: string;
  enabled: boolean;
  timeoutMs: number;
  maxRetries: number;
} = {
  webhookUrl: process.env.ANDROID_SYNC_WEBHOOK_URL || '',
  webhookSecret: process.env.ANDROID_SYNC_WEBHOOK_SECRET || 'gr_studios_android_sync_sec_default',
  enabled: process.env.ANDROID_SYNC_ENABLED !== 'false',
  timeoutMs: 10000,
  maxRetries: 5,
};

let firestoreDb: any = null;

export function initDispatcher(dbInstance: any) {
  firestoreDb = dbInstance;
  // Load saved config from Firestore singleton if available
  if (firestoreDb) {
    firestoreDb
      .collection('settings')
      .doc('sync_config')
      .get()
      .then((docSnap: any) => {
        if (docSnap.exists) {
          const data = docSnap.data();
          if (data.webhookUrl) configCache.webhookUrl = data.webhookUrl;
          if (data.webhookSecret) configCache.webhookSecret = data.webhookSecret;
          if (typeof data.enabled === 'boolean') configCache.enabled = data.enabled;
          console.log('[SyncDispatcher] Loaded persistent sync configuration from Firestore.');
        }
      })
      .catch((err: any) => {
        console.warn('[SyncDispatcher] Persistent config read notice:', err?.message);
      });
  }
}

export function updateSyncConfig(newConfig: Partial<typeof configCache>) {
  configCache = { ...configCache, ...newConfig };
  if (firestoreDb) {
    firestoreDb
      .collection('settings')
      .doc('sync_config')
      .set(
        {
          webhookUrl: configCache.webhookUrl,
          enabled: configCache.enabled,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      )
      .catch(() => {});
  }
}

export function getSyncConfig() {
  return {
    ...configCache,
    hasSecret: Boolean(configCache.webhookSecret),
    webhookSecretMasked: configCache.webhookSecret ? '••••••••' + configCache.webhookSecret.slice(-4) : 'Not configured',
  };
}

/**
 * Core event publishing function called by website mutations, R2 uploads, or app updates.
 */
export async function publishSyncEvent<T extends Record<string, any> = Record<string, any>>(
  eventType: SyncEventType,
  recordId: string,
  data: T,
  origin: 'website' | 'android' | 'r2_storage' = 'website'
): Promise<SyncEvent<T>> {
  const event: SyncEvent<T> = {
    eventId: generateEventId(),
    eventType,
    recordId,
    schemaVersion: '1.0',
    timestamp: new Date().toISOString(),
    data,
    origin,
    deliveryStatus: 'pending',
    retryCount: 0,
  };

  // 1. Save to durable outbox
  await saveEventToOutbox(event);

  // 2. Loop Protection: Do not dispatch back to Android if the update originated from Android
  if (origin === 'android') {
    await updateEventStatus(event.eventId, 'skipped', {
      error: 'App-originated change: Dispatch skipped to prevent circular synchronization loop.',
    });
    return event;
  }

  // 3. Trigger immediate asynchronous dispatch
  if (configCache.enabled && configCache.webhookUrl) {
    deliverWebhookEvent(event).catch((err) => {
      console.warn(`[SyncDispatcher] Immediate delivery attempt error for ${event.eventId}:`, err?.message);
    });
  } else {
    await updateEventStatus(event.eventId, 'pending', {
      error: configCache.webhookUrl ? 'Sync disabled' : 'No webhook URL configured (stored for pull/delta sync)',
    });
  }

  return event;
}

/**
 * Delivers a single synchronization event via HTTPS POST with HMAC-SHA256 signature.
 */
export async function deliverWebhookEvent(event: SyncEvent): Promise<WebhookDeliveryResult> {
  const startTime = Date.now();
  const targetUrl = configCache.webhookUrl;

  if (!targetUrl || !targetUrl.startsWith('http')) {
    const errorMsg = 'No valid HTTPS webhook endpoint configured';
    await updateEventStatus(event.eventId, 'pending', { error: errorMsg, incrementRetry: false });
    return { success: false, error: errorMsg, deliveryTimeMs: 0 };
  }

  const payloadString = JSON.stringify({
    eventId: event.eventId,
    eventType: event.eventType,
    recordId: event.recordId,
    schemaVersion: event.schemaVersion,
    timestamp: event.timestamp,
    origin: event.origin,
    data: event.data,
  });

  const timestampMs = Date.now();
  const { signatureHeader } = generateWebhookSignature(payloadString, configCache.webhookSecret, timestampMs);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), configCache.timeoutMs);

  try {
    const response = await fetch(targetUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'GR-Studios-AI-Webhook-Dispatcher/1.0',
        'x-gr-timestamp': timestampMs.toString(),
        'x-gr-signature': signatureHeader,
        'x-gr-event-id': event.eventId,
        'x-gr-event-type': event.eventType,
      },
      body: payloadString,
      signal: controller.signal,
    });

    clearTimeout(timeoutId);
    const duration = Date.now() - startTime;

    if (response.ok) {
      await updateEventStatus(event.eventId, 'delivered', {
        responseStatus: response.status,
        incrementRetry: false,
      });
      return { success: true, statusCode: response.status, deliveryTimeMs: duration };
    } else {
      const errorText = await response.text().catch(() => '');
      const errMsg = `Endpoint responded with status ${response.status}: ${errorText.substring(0, 150)}`;
      await updateEventStatus(event.eventId, 'failed', {
        error: errMsg,
        responseStatus: response.status,
        incrementRetry: true,
      });
      return { success: false, statusCode: response.status, error: errMsg, deliveryTimeMs: duration };
    }
  } catch (err: any) {
    clearTimeout(timeoutId);
    const duration = Date.now() - startTime;
    const isTimeout = err.name === 'AbortError';
    const errMsg = isTimeout
      ? `Webhook delivery timed out after ${configCache.timeoutMs}ms`
      : `Network error: ${err.message || String(err)}`;

    await updateEventStatus(event.eventId, 'failed', {
      error: errMsg,
      incrementRetry: true,
    });

    return { success: false, error: errMsg, deliveryTimeMs: duration };
  }
}

/**
 * Retries all eligible pending and failed outbox events with exponential backoff.
 */
export async function retryPendingEvents(): Promise<{ attempted: number; succeeded: number; failed: number }> {
  if (!configCache.enabled || !configCache.webhookUrl) {
    return { attempted: 0, succeeded: 0, failed: 0 };
  }

  const pendingEvents = await getPendingRetryEvents(configCache.maxRetries, 25);
  let succeeded = 0;
  let failed = 0;

  for (const event of pendingEvents) {
    // Check exponential backoff wait threshold: 2^retryCount seconds
    const retries = event.retryCount || 0;
    const minWaitMs = Math.min(Math.pow(2, retries) * 1000, 300000); // Max 5m
    if (event.lastAttemptAt) {
      const elapsed = Date.now() - new Date(event.lastAttemptAt).getTime();
      if (elapsed < minWaitMs) {
        // Not ready for retry yet
        continue;
      }
    }

    const res = await deliverWebhookEvent(event);
    if (res.success) {
      succeeded++;
    } else {
      failed++;
    }
  }

  return { attempted: pendingEvents.length, succeeded, failed };
}

/**
 * Periodic background outbox retry worker (runs every 60 seconds).
 */
let workerInterval: NodeJS.Timeout | null = null;
export function startOutboxRetryWorker(intervalMs = 60000) {
  if (workerInterval) return;
  workerInterval = setInterval(() => {
    retryPendingEvents().catch((err) => {
      console.warn('[SyncDispatcher] Background retry worker error:', err?.message);
    });
  }, intervalMs);
}

export function stopOutboxRetryWorker() {
  if (workerInterval) {
    clearInterval(workerInterval);
    workerInterval = null;
  }
}

/**
 * Fetches comprehensive monitoring stats for admin inspection.
 */
export async function getSyncMonitoringStatus() {
  return getOutboxStatusSummary(configCache.webhookUrl, Boolean(configCache.webhookSecret), configCache.enabled);
}
