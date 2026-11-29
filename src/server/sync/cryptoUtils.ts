import crypto from 'crypto';

/**
 * Generates an HMAC-SHA256 signature for server-to-server webhook requests.
 * Format adheres to modern industry standards (Stripe/GitHub style):
 *   payload: "${timestamp}.${rawBody}"
 *   header: "t=${timestamp},v1=${hexDigest}"
 */
export function generateWebhookSignature(
  rawBody: string,
  secret: string,
  timestamp: number = Date.now()
): { signatureHeader: string; timestamp: number } {
  const hmac = crypto.createHmac('sha256', secret);
  hmac.update(`${timestamp}.${rawBody}`);
  const digest = hmac.digest('hex');
  const signatureHeader = `t=${timestamp},v1=${digest}`;
  return { signatureHeader, timestamp };
}

/**
 * Verifies an incoming webhook signature against replay attacks and tampering.
 * - Extracts timestamp `t` and signature `v1`.
 * - Rejects if timestamp is older than toleranceMs (default 5 minutes).
 * - Constant-time comparison via crypto.timingSafeEqual.
 */
export function verifyWebhookSignature(
  rawBody: string,
  signatureHeader: string | undefined,
  secret: string,
  toleranceMs: number = 5 * 60 * 1000 // 5 minutes
): { valid: boolean; reason?: string; timestamp?: number } {
  if (!signatureHeader) {
    return { valid: false, reason: 'Missing x-gr-signature header' };
  }
  if (!secret) {
    return { valid: false, reason: 'Webhook secret is not configured' };
  }

  // Parse header: t=123456789,v1=abcdef...
  let timestamp: number | null = null;
  let signature: string | null = null;

  const parts = signatureHeader.split(',');
  for (const part of parts) {
    const [key, value] = part.trim().split('=');
    if (key === 't') {
      const parsed = parseInt(value, 10);
      if (!isNaN(parsed)) timestamp = parsed;
    } else if (key === 'v1') {
      signature = value;
    }
  }

  // Fallback for simple signature if header format is pure hex
  if (!signature && !timestamp && /^[a-f0-9]{64}$/i.test(signatureHeader.trim())) {
    signature = signatureHeader.trim();
  }

  if (!signature) {
    return { valid: false, reason: 'Invalid signature header format (expected t=...,v1=...)' };
  }

  // Replay Attack Check
  if (timestamp !== null) {
    const age = Math.abs(Date.now() - timestamp);
    if (age > toleranceMs) {
      return {
        valid: false,
        reason: `Request timestamp out of tolerance window (${Math.round(age / 1000)}s old, max ${toleranceMs / 1000}s allowed). Potential replay attack rejected.`,
        timestamp,
      };
    }
  }

  // Compute expected digest
  const dataToSign = timestamp !== null ? `${timestamp}.${rawBody}` : rawBody;
  const hmac = crypto.createHmac('sha256', secret);
  hmac.update(dataToSign);
  const expectedDigest = hmac.digest('hex');

  // Constant-time comparison
  try {
    const sigBuffer = Buffer.from(signature, 'hex');
    const expectedBuffer = Buffer.from(expectedDigest, 'hex');
    if (sigBuffer.length !== expectedBuffer.length) {
      return { valid: false, reason: 'Signature digest length mismatch', timestamp: timestamp || undefined };
    }
    const match = crypto.timingSafeEqual(sigBuffer, expectedBuffer);
    if (!match) {
      return { valid: false, reason: 'Signature verification failed (digest mismatch)', timestamp: timestamp || undefined };
    }
    return { valid: true, timestamp: timestamp || undefined };
  } catch (err: any) {
    return { valid: false, reason: `Verification error: ${err.message}`, timestamp: timestamp || undefined };
  }
}

/**
 * Generates a unique, monotonically sortable event ID.
 */
export function generateEventId(): string {
  const timestamp = Date.now();
  const randomSuffix = crypto.randomBytes(4).toString('hex');
  return `evt_${timestamp}_${randomSuffix}`;
}
