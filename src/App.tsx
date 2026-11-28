/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import Home from './pages/Home';

// Lazy-loaded routes for code splitting & initial JS reduction
const MobileApps = lazy(() => import('./pages/MobileApps'));
const About = lazy(() => import('./pages/About'));
const PrivacyPolicy = lazy(() => import('./pages/PrivacyPolicy'));
const FanSupport = lazy(() => import('./pages/FanSupport'));
const SupportCenter = lazy(() => import('./pages/SupportCenter'));
const TermsOfService = lazy(() => import('./pages/TermsOfService'));
const DMCAPolicy = lazy(() => import('./pages/DMCAPolicy'));
const RefundPolicy = lazy(() => import('./pages/RefundPolicy'));
const AcceptableUsePolicy = lazy(() => import('./pages/AcceptableUsePolicy'));
const Contact = lazy(() => import('./pages/Contact'));
const AccountSettings = lazy(() => import('./pages/AccountSettings'));
const MessagesPage = lazy(() => import('./pages/MessagesPage'));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'));
const CopyrightPage = lazy(() => import('./pages/CopyrightPage'));
const Newsroom = lazy(() => import('./pages/Newsroom'));
const Jobs = lazy(() => import('./pages/Jobs'));
const Developers = lazy(() => import('./pages/Developers'));
const Membership = lazy(() => import('./pages/Membership'));
const KeyboardShortcuts = lazy(() => import('./pages/KeyboardShortcuts'));
const SearchPage = lazy(() => import('./pages/SearchPage'));

const MusicLayout = lazy(() => import('./components/MusicLayout'));
const ArtistPage = lazy(() => import('./pages/ArtistPage'));
const ArtistStudio = lazy(() => import('./pages/ArtistStudio'));
const UploadPage = lazy(() => import('./pages/UploadPage'));
const LibraryPage = lazy(() => import('./pages/Library'));
const MusicFeed = lazy(() => import('./pages/Feed'));
const VideosPage = lazy(() => import('./pages/VideosPage'));
const DownloadsPage = lazy(() => import('./pages/DownloadsPage'));

const RadioStationSetup = lazy(() => import('./pages/RadioStationSetup'));
const TrackPage = lazy(() => import('./pages/TrackPage'));
const AlbumPage = lazy(() => import('./pages/AlbumPage'));
const PlaylistPage = lazy(() => import('./pages/PlaylistPage'));
const VideoPage = lazy(() => import('./pages/VideoPage'));
const WatchPairingPage = lazy(() => import('./pages/WatchPairingPage'));
const SignInPage = lazy(() => import('./pages/SignInPage'));
const SpotlightPage = lazy(() => import('./pages/SpotlightPage'));
const OAuthCallbackPage = lazy(() => import('./pages/OAuthCallbackPage'));

import { AuthProvider } from './contexts/AuthContext';
import { UserProfileProvider } from './contexts/UserProfileContext';
import { ArtistProvider } from './contexts/ArtistContext';
import { BrandingProvider } from './contexts/BrandingContext';
import { MusicPlayerProvider } from './contexts/MusicPlayerContext';
import { UploadProvider } from './contexts/UploadContext';
import { MusicPlayerBar } from './components/MusicPlayerBar';
import ScrollToTop from './components/ScrollToTop';

const RouteLoadingFallback = () => (
  <div className="min-h-[50vh] w-full flex flex-col items-center justify-center p-8">
    <div className="w-10 h-10 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin mb-4" />
    <span className="text-xs font-mono text-cyan-400 uppercase tracking-widest animate-pulse">Initializing Module...</span>
  </div>
);

export default function App() {
  const devBasename = import.meta.env.DEV && import.meta.env.BASE_URL.startsWith('/__dev/')
    ? import.meta.env.BASE_URL.slice(0, -1)
    : undefined;

  return (
    <AuthProvider>
      <UserProfileProvider>
        <ArtistProvider>
          <UploadProvider>
            <BrandingProvider>
              <MusicPlayerProvider>
                <Router basename={devBasename}>
                  <ScrollToTop />
                  <Layout>
                    <Suspense fallback={<RouteLoadingFallback />}>
                      <Routes>
                        <Route path="/" element={<Home />} />
                        <Route path="/zphris" element={<Navigate to="/music/artist" replace />} />
                        <Route path="/about" element={<About />} />
                        <Route path="/mobile-apps" element={<MobileApps />} />
                        <Route path="/founder/apps" element={<MobileApps manage />} />
                        <Route path="/privacy" element={<PrivacyPolicy />} />
                        <Route path="/terms" element={<TermsOfService />} />
                        <Route path="/support" element={<SupportCenter />} />
                        <Route path="/fan-support" element={<FanSupport />} />
                        <Route path="/dmca" element={<DMCAPolicy />} />
                        <Route path="/refund" element={<RefundPolicy />} />
                        <Route path="/aup" element={<AcceptableUsePolicy />} />
                        <Route path="/contact" element={<Contact />} />
                        <Route path="/admin" element={<Navigate to="/artist-studio" replace />} />
                        <Route path="/admin/mailbox" element={<Navigate to="/artist-studio" replace />} />
                        <Route path="/mailbox" element={<Navigate to="/artist-studio" replace />} />
                        {/* Dedicated Upload Route */}
                        <Route path="/upload" element={<UploadPage />} />

                        {/* Dynamic Track Routes */}
                        <Route path="/tracks/:trackSlug" element={<TrackPage />} />
                        <Route path="/track/:id" element={<TrackPage />} />
                        <Route path="/music/track/:id" element={<TrackPage />} />

                        {/* Dynamic Album Routes */}
                        <Route path="/albums/:albumSlug" element={<AlbumPage />} />
                        <Route path="/album/:id" element={<AlbumPage />} />
                        <Route path="/music/album/:id" element={<AlbumPage />} />

                        {/* Dynamic Playlist Routes */}
                        <Route path="/playlists/:playlistSlug" element={<PlaylistPage />} />
                        <Route path="/playlist/:id" element={<PlaylistPage />} />
                        <Route path="/music/playlist/:id" element={<PlaylistPage />} />

                        {/* Dynamic Video Routes */}
                        <Route path="/videos/:videoSlug" element={<VideoPage />} />
                        <Route path="/video/:id" element={<VideoPage />} />
                        <Route path="/music/video/:id" element={<VideoPage />} />
                        <Route path="/movies/:id" element={<VideoPage />} />

                        {/* User Profile & Dedicated Spotlight Routes */}
                        <Route path="/artists/:username/spotlight" element={<SpotlightPage />} />
                        <Route path="/artists/:username" element={<ArtistPage />} />
                        <Route path="/profile/:userId/spotlight" element={<SpotlightPage />} />
                        <Route path="/profile/spotlight" element={<SpotlightPage />} />
                        <Route path="/profile" element={<ArtistPage />} />
                        <Route path="/profile/about" element={<ArtistPage />} />
                        <Route path="/profile/:userId" element={<ArtistPage />} />
                        <Route path="/profile/:userId/about" element={<ArtistPage />} />
                        <Route path="/settings" element={<AccountSettings />} />
                        <Route path="/account" element={<Navigate to="/settings" replace />} />
                        <Route path="/account/security" element={<Navigate to="/settings" replace />} />
                        <Route path="/messages" element={<MessagesPage />} />
                        <Route path="/notifications" element={<NotificationsPage />} />
                        <Route path="/copyright" element={<CopyrightPage />} />
                        <Route path="/newsroom" element={<Newsroom />} />
                        <Route path="/jobs" element={<Jobs />} />
                        <Route path="/developers" element={<Developers />} />
                        <Route path="/membership" element={<Membership />} />
                        <Route path="/shortcuts" element={<KeyboardShortcuts />} />
                        <Route path="/search" element={<SearchPage />} />
                        <Route path="/watch" element={<WatchPairingPage />} />
                        <Route path="/sign-in" element={<SignInPage />} />
                        <Route path="/auth/callback" element={<OAuthCallbackPage />} />
                        <Route path="/auth/google/callback" element={<OAuthCallbackPage />} />
                        <Route path="/api/auth/google/callback" element={<OAuthCallbackPage />} />

                        {/* Legal aliases redirecting directly to Music policies */}
                        <Route path="/legal" element={<Navigate to="/terms" replace />} />
                        <Route path="/legal/terms" element={<Navigate to="/terms" replace />} />
                        <Route path="/legal/privacy" element={<Navigate to="/privacy" replace />} />
                        <Route path="/legal/refund" element={<Navigate to="/refund" replace />} />
                        <Route path="/legal/copyright-info" element={<Navigate to="/dmca" replace />} />
                        <Route path="/legal/community" element={<Navigate to="/aup" replace />} />
                        <Route path="/legal/:docId" element={<Navigate to="/terms" replace />} />

                        <Route element={<MusicLayout />}>
                          <Route path="/music" element={<Navigate to="/profile" replace />} />
                          <Route path="/videos" element={<VideosPage />} />
                          <Route path="/downloads" element={<DownloadsPage />} />
                          <Route path="/feed" element={<MusicFeed />} />
                          <Route path="/library" element={<LibraryPage />} />
                          <Route path="/music/artist" element={<Navigate to="/profile" replace />} />
                          <Route path="/artist-studio" element={<ArtistStudio />} />
                          <Route path="/music/studio" element={<ArtistStudio />} />
                          <Route path="/music/upload" element={<UploadPage />} />
                          <Route path="/music/radio-setup" element={<RadioStationSetup />} />
                          <Route path="/music/artist/admin" element={<Navigate to="/artist-studio" replace />} />
                          <Route path="/music/admin" element={<Navigate to="/artist-studio" replace />} />
                        </Route>
                      </Routes>
                    </Suspense>
                  </Layout>
                <MusicPlayerBar />
                </Router>
              </MusicPlayerProvider>
            </BrandingProvider>
          </UploadProvider>
        </ArtistProvider>
      </UserProfileProvider>
    </AuthProvider>
  );
}
