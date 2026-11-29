export interface ArtistPolicies {
  tos: string;
  privacy: string;
  copyright: string;
  licensing: string;
  usageRules: string;
}

export interface ArtistProfile {
  artistName: string;
  artistBrand: string;
  label: string;
  artistType: string;
  status: string;
  location: string;
  shortDescription: string;
  biography: string;
  longDescription: string;
  creativePhilosophy: string;
  website: string;
  email: string;
  discordUrl: string;
  soundCloudUrl: string;
  featuredImageId: string;
  photoUrl?: string;
  coverUrl?: string;
  ownerUid?: string;
  policies: ArtistPolicies;
  updatedAt?: any;
  updatedBy?: string;
}

export interface ArtistImage {
  id: string;
  url: string;
  title: string;
  caption: string;
  description: string;
  altText: string;
  category: 'portraits' | 'promotional' | 'artwork' | 'albums' | 'gallery';
  featured: boolean;
  displayOrder: number;
  published: boolean;
  uploadDate: string;
  credit: string;
}

export interface TrackDossier {
  title?: string;
  overview?: string;
  lyrics?: string;
  conceptMeaning?: string;
  genreStyle?: string;
  credits?: string;
  productionNotes?: string;
  releaseInfo?: string;
  copyrightOwnership?: string;
  soundCloudUrl?: string;
  additionalNotes?: string;
  supportingLinks?: string;
  showDossier?: boolean;
}

export interface TrackItem {
  id: string;
  trackNumber: number;
  title: string;
  soundCloudUrl?: string;
  duration?: string;
  genre?: string;
  audioUrl?: string;
  dossier?: TrackDossier;
}

export interface AlbumDossier {
  title?: string;
  overview?: string;
  artisticVision?: string;
  genreStyle?: string;
  credits?: string;
  productionNotes?: string;
  releaseInfo?: string;
  tracklistNotes?: string;
  copyrightOwnership?: string;
  additionalNotes?: string;
  supportingLinks?: string;
  showDossier?: boolean;
}

export interface AlbumRecord {
  id: string;
  name: string;
  slug?: string;
  description: string;
  imageUrl: string;
  genre: string;
  releaseDate: string;
  soundCloudUrl: string;
  artistId: string;
  artistName?: string;
  published?: boolean;
  tracks?: TrackItem[];
  dossier?: AlbumDossier;
  ownerUid?: string;
  userId?: string;
  createdAt?: any;
  updatedAt?: any;
}

export interface CatalogSectionSettings {
  badge: string;
  heading: string;
  description: string;
}

export interface MusicRelease {
  id: string;
  songTitle: string;
  slug?: string;
  trackNumber?: number;
  album: string;
  releaseType: 'Album' | 'Single' | 'EP' | 'SoundCloud Release' | 'Promotional' | 'Experimental';
  releaseDate: string;
  genre: string;
  musicStyle: string;
  description: string;
  lyricsStatus: 'Available' | 'Instrumental' | 'Vocal / Beatbox' | 'Pending';
  audioUrl?: string;
  videoUrl?: string;
  mediaType?: 'audio' | 'video';
  mimeType?: string;
  subtitlesUrl?: string;
  subtitlesLabel?: string;
  audioOnly?: boolean;
  coverArtwork: string;
  soundcloudAlbumUrl?: string;
  soundCloudUrl?: string;
  streamingLinks?: {
    soundcloud?: string;
    spotify?: string;
    apple?: string;
    youtube?: string;
    audiomack?: string;
    direct?: string;
  };
  explicit: boolean;
  isrc?: string;
  upc?: string;
  copyright: string;
  credits: string;
  published: boolean;
  displayOrder: number;
  scheduledReleaseDate?: string;
  tracks?: TrackItem[];
  isAlbumTrack?: boolean;
  parentAlbumId?: string;
  publishingDestinations?: string[];
  ownerUid?: string;
  userId?: string;
}

export interface ArtistAnnouncement {
  id: string;
  title: string;
  date: string;
  category: 'Release' | 'Notice' | 'Licensing' | 'Studio Update';
  content: string;
  pinned: boolean;
  published: boolean;
}

export interface R2MusicBackup {
  id?: string;
  trackId?: string;
  songTitle?: string;
  album?: string;
  sourceAudioUrl: string;
  sourcePath?: string;
  r2Bucket: string;
  r2ObjectKey: string;
  r2PublicUrl: string;
  fileSize: number;
  r2Size?: number;
  contentType: string;
  verified: boolean;
  status?: 'pending' | 'copying' | 'backed_up' | 'failed' | 'verification_failed';
  backupTimestamp: string;
  completedAt?: string;
  lastAttemptAt?: string;
  sha256?: string;
  md5?: string;
  etag?: string;
  error?: string;
}

export interface DiscoveredMusicItem {
  id: string;
  objectPath: string;
  filename: string;
  sourceUrl: string;
  sourceSize: number;
  contentType: string;
  format: string;
  trackId?: string;
  songTitle?: string;
  album?: string;
  status: 'pending' | 'copying' | 'backed_up' | 'failed' | 'verification_failed';
  r2Bucket: string;
  r2ObjectKey: string;
  r2Size?: number;
  r2Exists: boolean;
  verified: boolean;
  sha256?: string;
  etag?: string;
  error?: string;
  lastSynced?: string;
}

export interface BackupScanResponse {
  success: boolean;
  totalDiscovered: number;
  eligibleFiles: DiscoveredMusicItem[];
  summary: {
    total: number;
    wavCount: number;
    mp3Count: number;
    otherCount: number;
    totalBytes: number;
    alreadyBackedUp: number;
    pending: number;
    failed: number;
    lastSuccessfulSync?: string;
  };
}

export interface PreSyncTestResult {
  success: boolean;
  testedAt: string;
  wavTest?: {
    file: string;
    sourceSize: number;
    r2Size: number;
    sha256?: string;
    md5?: string;
    etag?: string;
    passed: boolean;
  };
  mp3Test?: {
    file: string;
    sourceSize: number;
    r2Size: number;
    sha256?: string;
    md5?: string;
    etag?: string;
    passed: boolean;
    note?: string;
  };
  moviesIsolationVerified: boolean;
  idempotencyVerified: boolean;
  sourceSupabasePlayable: boolean;
  readyForBulkBackup: boolean;
  details: string[];
}

export interface MovieRecord {
  published: boolean;
  id: string;
  title: string;
  synopsis: string;
  posterUrl: string;
  genre: string;
  releaseDate: string;
  runtime: string;
  publicationStatus: 'published' | 'draft' | 'archived';
  description?: string;
  creator?: string;
  ownerUid?: string;
  userId?: string;
  r2Bucket: string;
  r2ObjectKey: string;
  videoUrl: string;
  fileSize?: number;
  subtitlesUrl?: string;
  subtitlesLabel?: string;
  director?: string;
  cast?: string;
  rating?: string;
  createdAt?: string;
  updatedAt?: string;
}
