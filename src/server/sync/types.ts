/**
 * GR Studios AI — Android App Webhook & Synchronization Types
 */

export type SyncEventType =
  | 'artist.updated'
  | 'track.created'
  | 'track.updated'
  | 'track.deleted'
  | 'album.created'
  | 'album.updated'
  | 'artwork.updated'
  | 'music.uploaded'
  | 'catalog.updated';

export interface SyncEvent<T = Record<string, any>> {
  eventId: string;
  eventType: SyncEventType;
  recordId: string;
  schemaVersion: string;
  timestamp: string;
  data: T;
  origin: 'website' | 'android' | 'r2_storage';
  deliveryStatus?: 'pending' | 'delivered' | 'failed' | 'skipped';
  retryCount?: number;
  lastAttemptAt?: string;
  lastError?: string;
  responseStatus?: number;
}

export interface WebhookDeliveryResult {
  success: boolean;
  statusCode?: number;
  error?: string;
  deliveryTimeMs: number;
}

export interface SyncConfig {
  webhookUrl: string;
  webhookSecret: string;
  enabled: boolean;
  autoRetry: boolean;
  maxRetries: number;
  timeoutMs: number;
  updatedAt?: string;
}

export interface SyncStatusSummary {
  configured: boolean;
  webhookUrl: string;
  hasSecret: boolean;
  enabled: boolean;
  totalEvents: number;
  pendingCount: number;
  deliveredCount: number;
  failedCount: number;
  recentEvents: SyncEvent[];
  lastDeliveredAt?: string;
  lastFailedAt?: string;
}

export interface AppTrackUpdatePayload {
  trackId: string;
  songTitle?: string;
  album?: string;
  genre?: string;
  musicStyle?: string;
  description?: string;
  lyrics?: string;
  lyricsStatus?: 'Available' | 'Instrumental' | 'Vocal / Beatbox' | 'Pending';
  audioUrl?: string;
  coverArtwork?: string;
  explicit?: boolean;
  published?: boolean;
  displayOrder?: number;
  updatedAt?: string;
  version?: number | string;
}

export interface AppAlbumUpdatePayload {
  albumId: string;
  name?: string;
  description?: string;
  imageUrl?: string;
  genre?: string;
  releaseDate?: string;
  tracks?: any[];
  published?: boolean;
  updatedAt?: string;
}

export interface AppArtistUpdatePayload {
  artistName?: string;
  artistBrand?: string;
  shortDescription?: string;
  biography?: string;
  creativePhilosophy?: string;
  location?: string;
  website?: string;
  photoUrl?: string;
  coverUrl?: string;
  updatedAt?: string;
}
