import { apiFetch } from "../../../packages/api-client/index.mjs";
import Feed from './Feed';
import { memberApi } from '../lib/memberApi';
import { getVisibleDocuments } from '../lib/visibleDocuments';
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Sparkles, 
  Disc, 
  Music, 
  Play, 
  Pause, 
  ExternalLink, 
  Camera, 
  Share2, 
  Heart, 
  Plus, 
  Edit3, 
  Repeat, 
  ListMusic, 
  CheckCircle2, 
  ShieldCheck,
  BarChart2,
  Radio, 
  Layers, 
  AlertCircle,
  Tag,
  Clock,
  Volume2,
  Trash2,
  MessageSquare,
  UserPlus,
  Film,
  Video, Info
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { collection, query, where, getDocs, onSnapshot, doc, setDoc, deleteDoc, getDoc, addDoc, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { supabase } from '../lib/supabase';
import { useArtist } from '../contexts/ArtistContext';
import { useAuth } from '../contexts/AuthContext';
import { useUserProfile } from '../contexts/UserProfileContext';
import { useMusicPlayer } from '../contexts/MusicPlayerContext';
import UserAvatar from '../components/UserAvatar';
import { MovieRecord } from '../types/artist';
import { fetchMovies } from '../lib/r2Client';
import { slugify, slugifyWithId } from '../lib/slugUtils';
import { SpotlightEditorModal, SpotlightItem } from '../components/music/SpotlightEditorModal';
import { ConvertPlaylistModal } from '../components/music/ConvertPlaylistModal';
import { VinylReleaseModal } from '../components/music/VinylReleaseModal';
import { EditAlbumModal } from '../components/artist/EditAlbumModal';
import { EditTrackModal } from '../components/artist/EditTrackModal';
import { DeleteConfirmationDialog } from '../components/common/DeleteConfirmationDialog';
import { MusicRelease } from '../types/artist';
import { deleteTrack, deleteAlbum, deletePlaylist } from '../lib/music-management';
import { extractIndividualAudioTracks, extractAlbumContainers } from '../lib/catalogUtils';
import { NeutralArtworkPlaceholder } from '../components/music/NeutralArtworkPlaceholder';

const WaveformVisualizer: React.FC<{ isPlaying: boolean; duration?: string }> = ({ isPlaying, duration = '4:20' }) => {
  const bars = [15, 28, 42, 60, 75, 50, 85, 98, 65, 45, 80, 92, 100, 88, 70, 55, 80, 95, 85, 62, 48, 32, 68, 88, 98, 72, 52, 42, 62, 82, 92, 78, 58, 38, 22, 48, 68, 88, 98, 82, 62, 42, 58, 78, 88, 68, 48, 32];
  return (
    <div className="flex items-center gap-1 h-12 w-full bg-slate-950/80 px-3 py-1.5 rounded-lg border border-white/10 my-2 relative overflow-hidden group">
      <div className="flex items-end gap-[2px] h-full flex-1">
        {bars.map((h, i) => (
          <div
            key={`bar-${i}`}
            className={`flex-1 rounded-xs transition-all duration-200 ${
              isPlaying && i < 22 
                ? 'bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.8)]' 
                : 'bg-slate-700 group-hover:bg-slate-500'
            }`}
            style={{ height: `${h}%` }}
          />
        ))}
      </div>
      <span className="text-[10px] font-mono text-cyan-400 font-bold ml-2 shrink-0">{duration}</span>
    </div>
  );
};

export default function ArtistPage() {
  const { profile: legacyArtistProfile, saveProfile, catalog, refreshCatalog } = useArtist();
  const { user, isAdmin, isArtistPro, isArtistVip } = useAuth();
  const { profiles, updateProfile, fetchProfile } = useUserProfile();
  const { currentTrack, isPlaying, playTrack, playAlbum, togglePlay, setIsPlayerHidden } = useMusicPlayer();
  const navigate = useNavigate();

  // Entitlements
  const isVerifiedArtist = false;
  const isFounder = isAdmin || (user as any)?.isFounder === true;
  const isVinylEligible = isArtistPro || isVerifiedArtist || isFounder;

  // Tabs strictly matching rule: 1. All, 2. Popular Tracks, 3. Tracks, 4. Albums, 5. Videos, 6. Playlists, 7. Reposts, 8. Vinyl (if eligible)
  const [activeTab, setActiveTab] = useState<'about' | 'all' | 'popular' | 'tracks' | 'albums' | 'videos' | 'playlists' | 'reposts' | 'vinyl' | 'posts' | 'reels'>('posts');
  const [profileMovies, setProfileMovies] = useState<MovieRecord[]>([]);

  useEffect(() => {
    fetchMovies().then(movies => {
      setProfileMovies(movies.filter(m =>
        (m.published === true || m.publicationStatus === 'published') &&
        ((m as any).ownerUid === activeUserId || (m as any).userId === activeUserId)
      ));
    }).catch(() => {});
  }, []);

  // Spotlight State
  const [spotlightItems, setSpotlightItems] = useState<SpotlightItem[]>([]);
  const [isSpotlightModalOpen, setIsSpotlightModalOpen] = useState(false);

  const handleOpenSpotlight = () => {
    setIsPlayerHidden(true);
    setIsSpotlightModalOpen(true);
  };

  const handleCloseSpotlight = () => {
    setIsSpotlightModalOpen(false);
    setIsPlayerHidden(false);
  };

  useEffect(() => {
    return () => {
      setIsPlayerHidden(false);
    };
  }, [setIsPlayerHidden]);
  const [editingTrack, setEditingTrack] = useState<any>(null);
  const [isEditTrackModalOpen, setIsEditTrackModalOpen] = useState(false);
  const [editingAlbum, setEditingAlbum] = useState<any>(null);
  const [isEditAlbumModalOpen, setIsEditAlbumModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState<{
    isOpen: boolean;
    id: string;
    title: string;
    type: 'track' | 'album' | 'playlist';
    collection: string;
    bucket?: string;
    objectKey?: string;
  }>({ isOpen: false, id: '', title: '', type: 'track', collection: '' });
  const [isEditingAbout, setIsEditingAbout] = useState(false);
  const [aboutText, setAboutText] = useState('');
  const [resolvedUid,setResolvedUid]=useState('');
  const [editingIdentity,setEditingIdentity]=useState(false);
  const [identityName,setIdentityName]=useState(''),[identityTag,setIdentityTag]=useState(''),[identityError,setIdentityError]=useState(''),[identitySaving,setIdentitySaving]=useState(false);

  const { userId: urlUserId, username } = useParams<{ userId?: string; username?: string }>();
  const matchingProfileUid = username
    ? Object.keys(profiles).find(k => {
        const p = profiles[k];
        return p?.username === username || slugify(p?.displayName || '') === slugify(username) || k === username;
      })
    : undefined;
  const activeUserId = urlUserId || resolvedUid || matchingProfileUid || (username ? '' : user?.uid || 'To3u7iFmjIQ0adPbSrOqHGLDcor1');
  useEffect(()=>{setResolvedUid('');if(!username)return;let active=true;(async()=>{
    const slug=username.replace(/^@+/,'').toLowerCase();
    for(const [field,value] of [['profileSlug',slug],['username','@'+username.replace(/^@+/, '')],['username',username]]){
      const result=await getDocs(query(collection(db,'public_profiles'),where(field,'==',value)));
      if(!result.empty){if(active){setResolvedUid(result.docs[0].id);await fetchProfile(result.docs[0].id)}return}
    }
  })().catch(console.error);return()=>{active=false}},[username]);
  const isOwnProfile = user?.uid === activeUserId;
  const viewedProfile = profiles[activeUserId] || null;
  const isFounderProfile = activeUserId === 'To3u7iFmjIQ0adPbSrOqHGLDcor1';
  const profile = {
    ...legacyArtistProfile,
    ownerUid: activeUserId,
    artistName: viewedProfile?.displayName || (isOwnProfile ? user?.displayName : '') || (isFounderProfile ? legacyArtistProfile.artistName : 'Member'),
    artistBrand: viewedProfile?.displayName || (isOwnProfile ? user?.displayName : '') || (isFounderProfile ? legacyArtistProfile.artistBrand : 'Member'),
    photoUrl: viewedProfile?.photoURL || (isFounderProfile ? legacyArtistProfile.photoUrl : ''),
    coverUrl: viewedProfile?.coverUrl || (isFounderProfile ? legacyArtistProfile.coverUrl : ''),
    biography: viewedProfile?.bio || (isFounderProfile ? legacyArtistProfile.biography : ''),
    longDescription: viewedProfile?.about || (isFounderProfile ? legacyArtistProfile.longDescription : ''),
    shortDescription: viewedProfile?.bio || (isFounderProfile ? legacyArtistProfile.shortDescription : ''),
    website: viewedProfile?.websiteUrl || (isFounderProfile ? legacyArtistProfile.website : ''),
    location: isFounderProfile ? legacyArtistProfile.location : '',
    discordUrl: isFounderProfile ? legacyArtistProfile.discordUrl : '',
    soundCloudUrl: isFounderProfile ? legacyArtistProfile.soundCloudUrl : '',
    email: '', label: isFounderProfile ? legacyArtistProfile.label : '',
    status: isFounderProfile ? 'Founder' : (viewedProfile as any)?.badge === 'artist' ? 'Artist' : 'Member',
  };

  useEffect(() => {
    setPlaylists([]);
    if (!activeUserId) return;
    const filters = [where('ownerUid','==',activeUserId)];
    if (!isOwnProfile) filters.push(where('published','==',true));
    return onSnapshot(query(collection(db,'playlists'),...filters),snapshot => setPlaylists(snapshot.docs.map(d => ({...d.data(),id:d.id}))),console.error);
  }, [activeUserId,user?.uid]);

  // Sync aboutText with profile data when it loads
  useEffect(() => {
    if (viewedProfile?.about) {
      setAboutText(viewedProfile.about);
    } else if (activeUserId === profile.ownerUid && profile.biography) {
      setAboutText(profile.biography);
    }
  }, [viewedProfile, activeUserId, profile.ownerUid, profile.biography]);

  // Playlists & Albums State
  const [playlists, setPlaylists] = useState<any[]>([]);
  const [convertingPlaylist, setConvertingPlaylist] = useState<any | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Reposts State
  const [reposts, setReposts] = useState<any[]>([]);

  // Vinyl State
  const [vinylReleases, setVinylReleases] = useState<any[]>([]);
  const [isVinylModalOpen, setIsVinylModalOpen] = useState(false);

  // Popularity Listening Data State
  const [popularTracks, setPopularTracks] = useState<{ track: MusicRelease; playCount: number }[]>([]);
  const [loadingPopularity, setLoadingPopularity] = useState(false);

  const coverUrl = viewedProfile?.coverUrl || profile.coverUrl || `${import.meta.env.BASE_URL}assets/zphris_studio_banner.jpg`;
  const avatarUrl = viewedProfile?.photoURL || profile.photoUrl || user?.photoURL || '';
  const ownerUid = activeUserId;
  const [isFollowing,setIsFollowing]=useState(false);
  useEffect(()=>{setIsFollowing(false);if(!user||!ownerUid||ownerUid===user.uid)return;return onSnapshot(doc(db,'follows',`${user.uid}_${ownerUid}`),snapshot=>setIsFollowing(snapshot.exists()));},[user?.uid,ownerUid]);

  const publishedCatalog = catalog.filter(c => {
    if ((c.ownerUid || c.userId || (c as any).artistId) !== activeUserId) return false;
    const isOwner = user?.uid === activeUserId;
    if (c.published === false && !isOwner) return false;
    if (c.scheduledReleaseDate && new Date(c.scheduledReleaseDate) > new Date()) return false;
    return true;
  });

  // Extract individual audio tracks ONLY (excluding movies/videos and parent album containers)
  const allIndividualTracks = extractIndividualAudioTracks(publishedCatalog);

  // Recent Tracks (individual audio tracks sorted newest first)
  const recentTracks = [...allIndividualTracks].sort((a, b) => {
    const dateA = new Date(a.releaseDate || '2026-01-01').getTime();
    const dateB = new Date(b.releaseDate || '2026-01-01').getTime();
    return dateB - dateA;
  });

  // Albums section includes parent Album / EP containers only (excluding videos and standalone singles)
  const albumsList = extractAlbumContainers(publishedCatalog);
  const tracksList = recentTracks;

  const fetchProfileMovies = async () => {
    try {
      const movies = await fetchMovies();
      setProfileMovies(movies.filter(m =>
        (m.published === true || m.publicationStatus === 'published') &&
        ((m as any).ownerUid === activeUserId || (m as any).userId === activeUserId)
      ));
    } catch (err) {
      console.warn('Error fetching profile movies:', err);
    }
  };

  useEffect(() => {
    fetchSpotlight();

    fetchReposts();
    fetchProfileMovies();
    if (isVinylEligible) {
      fetchVinylReleases();
    }
    fetchPopularityData();
    
    // Ensure we have the profile loaded in UserProfileContext
    if (activeUserId && !profiles[activeUserId]) {
      fetchProfile(activeUserId);
    }
  }, [activeUserId, ownerUid, isVinylEligible]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // 1. FETCH SPOTLIGHT
  const fetchSpotlight = async () => {
    try {
      const res = await apiFetch(`/api/music/spotlight/${ownerUid}`);
      if (res.ok) {
        const data = await res.json();
        if (data.spotlight && Array.isArray(data.spotlight.items)) {
          setSpotlightItems(data.spotlight.items);
          return;
        }
      }
      // Firestore direct fallback
      try {
        const snap = await getDoc(doc(db, 'user_spotlight', ownerUid));
        if (snap.exists() && Array.isArray(snap.data().items)) {
          setSpotlightItems(snap.data().items);
        }
      } catch (fErr) {
        handleFirestoreError(fErr, OperationType.GET, `user_spotlight/${ownerUid}`);
      }
    } catch (err) {
      console.warn('Notice fetching spotlight:', err);
    }
  };

  const handleSaveSpotlight = async (newItems: SpotlightItem[]) => {
    try {
      const res = await apiFetch('/api/music/spotlight/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await user!.getIdToken()}` },
        body: JSON.stringify({ userId: ownerUid, spotlightItems: newItems.slice(0, 5) }),
      });
      if (res.ok) {
        setSpotlightItems(newItems.slice(0, 5));
        showToast('Spotlight saved successfully!');
      } else {
        throw new Error('Failed to save spotlight on server');
      }
    } catch (err) {
      console.error('Error saving spotlight via API:', err);
      // Firestore fallback
      try {
        await setDoc(doc(db, 'user_spotlight', ownerUid), { userId: ownerUid, items: newItems.slice(0, 5), updatedAt: new Date().toISOString() });
        setSpotlightItems(newItems.slice(0, 5));
        showToast('Spotlight saved successfully!');
      } catch (fErr) {
        handleFirestoreError(fErr, OperationType.WRITE, `user_spotlight/${ownerUid}`);
      }
    }
  };

  // Deletion Handlers
  const handleDeleteTrack = async (trackId: string, title: string, bucket?: string, objectKey?: string) => {
    handleOpenDeleteModal(trackId, title, 'track', 'artist_catalog', bucket, objectKey);
  };

  const handleDeleteAlbum = async (albumId: string, title: string, bucket?: string, objectKey?: string) => {
    handleOpenDeleteModal(albumId, title, 'album', 'albums', bucket, objectKey);
  };

  const handleOpenDeleteModal = (id: string, title: string, type: 'track' | 'album' | 'playlist', collection: string, bucket?: string, objectKey?: string) => {
    setDeleteConfirmation({ isOpen: true, id, title, type, collection, bucket, objectKey });
  };

  const handleConfirmDelete = async () => {
    if (isDeleting) return;
    setIsDeleting(true);
    const { id, type, collection, bucket, objectKey } = deleteConfirmation;
    try {
        const token = await user?.getIdToken();
        if (!token) throw new Error('Authentication required');
        const queryParams = new URLSearchParams();
        if (bucket) queryParams.append('bucket', bucket);
        if (objectKey) queryParams.append('objectKey', objectKey);
        
        const response = await apiFetch(`/api/music/catalog/${collection}/${encodeURIComponent(id)}${queryParams.toString() ? `?${queryParams.toString()}` : ''}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (!response.ok) {
          const resJson = await response.json().catch(() => ({}));
          throw new Error(resJson.error || resJson.details || 'Failed to delete item');
        }
        
  

        await refreshCatalog();
        if (type === 'playlist') {
          setPlaylists(prev => prev.filter(p => p.id !== id));
          await fetchPlaylists();
        }
        showToast(`${type === 'track' ? 'Track' : type === 'album' ? 'Album' : 'Playlist'} deleted successfully!`);
    } catch (e: any) {
        showToast(e.message || 'Failed to delete.');
    } finally {
        setIsDeleting(false);
        setDeleteConfirmation({ ...deleteConfirmation, isOpen: false });
    }
  };


  const handleDeletePlaylist = async (playlistId: string, title: string) => {
    handleOpenDeleteModal(playlistId, title, 'playlist', 'playlists');
  };

  // 2. FETCH PLAYLISTS
  const fetchPlaylists = async () => {
    try {
      try {
        const snap = await getVisibleDocuments('playlists');
        if (!snap.empty) {
          const loaded = snap.docs
            .map(d => ({ id: d.id, ...d.data() }))
            .filter((playlist: any) => {
              const playlistOwner = playlist.ownerUid || playlist.userId;
              return playlistOwner === activeUserId && (playlist.isPublic !== false || user?.uid === playlistOwner);
            });
          setPlaylists(loaded);
          return;
        }
      } catch (fErr) {
        handleFirestoreError(fErr, OperationType.LIST, 'playlists');
      }

      // Fallback cached user playlists
      const cached = localStorage.getItem(`grstudios_user_playlists:${activeUserId}`);
      if (cached) {
        const cachedPlaylists = JSON.parse(cached);
        setPlaylists(cachedPlaylists.filter((playlist: any) => {
          const playlistOwner = playlist.ownerUid || playlist.userId;
          return playlistOwner === activeUserId && (playlist.isPublic !== false || user?.uid === playlistOwner);
        }));
      }
    } catch (err) {
      console.warn('Notice fetching playlists:', err);
    }
  };

  // CONVERT PLAYLIST TO ALBUM
  const handleConfirmConvertPlaylist = async (playlistId: string, sourcePlaylist: any) => {
    try {
      const res = await apiFetch('/api/music/playlists/convert-to-album', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await user!.getIdToken()}` },
        body: JSON.stringify({ userId: ownerUid, playlistId, playlist: sourcePlaylist }),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || 'Conversion failed');
      }

      // Update UI state
      setPlaylists(prev => prev.filter(p => p.id !== playlistId));
      await refreshCatalog();
      showToast(`Playlist "${sourcePlaylist.title || sourcePlaylist.name}" converted to Album successfully!`);
    } catch (err: any) {
      console.error('Conversion error:', err);
      throw new Error(err.message || 'Failed to convert playlist into album');
    }
  };

  // 3. FETCH REPOSTS
  const fetchReposts = async () => {
    try {
      const q = query(collection(db, 'user_reposts'));
      const snap = await getDocs(q);
      if (!snap.empty) {
        const loaded = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        setReposts(loaded);
      }
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.LIST, 'user_reposts');
      } catch (fErr) {
        console.warn('Notice fetching reposts:', fErr);
      }
    }
  };

  const handleUnrepost = async (repostId: string) => {
    try {
      await deleteDoc(doc(db, 'user_reposts', repostId));
      setReposts(prev => prev.filter(r => r.id !== repostId));
      showToast('Repost removed.');
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.DELETE, `user_reposts/${repostId}`);
      } catch (fErr) {
        console.error('Failed to unrepost:', fErr);
      }
    }
  };

  // 4. FETCH VINYL RELEASES
  const fetchVinylReleases = async () => {
    try {
      const res = await apiFetch(`/api/music/vinyl/releases/${ownerUid}?isArtistPro=${isArtistPro}&isVerified=${isVerifiedArtist}&isAdmin=${isAdmin}`);
      if (res.ok) {
        const data = await res.json();
        if (data.releases) {
          setVinylReleases(data.releases);
          return;
        }
      }
      // Firestore fallback
      try {
        const snap = await getDocs(collection(db, 'vinyl_releases'));
        if (!snap.empty) {
          setVinylReleases(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        }
      } catch (fErr) {
        handleFirestoreError(fErr, OperationType.LIST, 'vinyl_releases');
      }
    } catch (err) {
      console.warn('Notice fetching vinyl releases:', err);
    }
  };

  const handleSaveVinylRelease = async (releaseData: any) => {
    try {
      const res = await apiFetch('/api/music/vinyl/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await user!.getIdToken()}` },
        body: JSON.stringify({
          userId: ownerUid,
          isArtistPro,
          isVerified: isVerifiedArtist,
          isAdmin,
          release: releaseData,
        }),
      });

      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson.error || 'Failed to create vinyl release');
      }

      const resData = await res.json();
      setVinylReleases(prev => [resData.release, ...prev]);
      showToast('Vinyl release created successfully!');
    } catch (err: any) {
      console.error('Error saving vinyl release:', err);
      alert(err.message || 'Failed to create vinyl release');
    }
  };

  // 5. FETCH POPULARITY DATA (Plays from OTHER users)
  const fetchPopularityData = async () => {
    setLoadingPopularity(true);
    try {
      const snap = await getDocs(collection(db, 'track_plays'));
      if (!snap.empty) {
        const countsMap: Record<string, number> = {};
        snap.docs.forEach(d => {
          const data = d.data();
          // Exclude owner's own listens
          if (data.trackId && data.listenerUid !== ownerUid) {
            countsMap[data.trackId] = (countsMap[data.trackId] || 0) + 1;
          }
        });

        const ranked = allIndividualTracks
          .map(track => ({
            track,
            playCount: countsMap[track.id] || 0,
          }))
          .filter(item => item.playCount > 0)
          .sort((a, b) => b.playCount - a.playCount);

        setPopularTracks(ranked);
      } else {
        setPopularTracks([]);
      }
    } catch (err) {
      console.warn('Notice fetching popularity data:', err);
      setPopularTracks([]);
    } finally {
      setLoadingPopularity(false);
    }
  };

  // RECORD TRACK PLAY
  const handlePlayTrackWithAnalytics = async (track: MusicRelease) => {
    playTrack(track);
    try {
      apiFetch('/api/music/track-play', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await user!.getIdToken()}` },
        body: JSON.stringify({
          trackId: track.id,
          listenerUid: user?.uid || 'anonymous',
          ownerUid,
        }),
      }).catch(() => {});
    } catch (_) {}
  };

  const playEntireAlbum = (album: any) => {
    console.log('Playing album:', album.songTitle, 'Tracks:', album.tracks);
    if (!album.tracks || album.tracks.length === 0) {
      // If it's technically an album but has no sub-tracks, just play it as a single
      handlePlayTrackWithAnalytics(album);
      return;
    }

    const mappedTracks: MusicRelease[] = album.tracks.map((t: any, idx: number) => ({
      id: t.id || `atrack-${idx}-${album.id}`,
      songTitle: t.title || t.songTitle || `Track ${idx + 1}`,
      album: album.songTitle,
      releaseType: album.releaseType || 'Album',
      coverArtwork: t.coverArtwork || album.coverArtwork || '',
      audioUrl: t.audioUrl,
      trackNumber: t.trackNumber || (idx + 1),
      genre: t.genre || album.genre,
      published: true,
      releaseDate: album.releaseDate,
      description: album.description,
      explicit: album.explicit || false,
      copyright: album.copyright || '',
      credits: album.credits || '',
      displayOrder: t.trackNumber || idx,
      musicStyle: album.musicStyle || '',
      lyricsStatus: 'Available',
      isAlbumTrack: true
    }));

    console.log('Mapped album tracks:', mappedTracks);
    playAlbum(mappedTracks);
  };

  // Banner & Avatar Upload Handlers
  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const uploadImage = async (file: File, folder: string) => {
      const reader = new FileReader();
      return new Promise<string>((resolve, reject) => {
        reader.onloadend = async () => {
          try {
            const idToken = await user?.getIdToken();
            const response = await apiFetch('/api/upload-media', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${idToken}`
              },
              body: JSON.stringify({
                dataBase64: reader.result,
                filename: file.name,
                mimeType: file.type,
                folder,
                userId: user?.uid
              })
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Upload failed');
            resolve(data.publicUrl);
          } catch (err) {
            reject(err);
          }
        };
        reader.readAsDataURL(file);
      });
    };

    uploadImage(file, 'avatars').then(async (url) => {
        try {
            await saveProfile({ ...profile, photoUrl: url });
            if (user?.uid) {
                await updateProfile({ photoURL: url, coverUrl });
            }
            showToast('Profile photo updated successfully!');
        } catch (err) {
            console.error('Failed to save avatar:', err);
        }
    }).catch(err => console.error('Failed to upload avatar:', err));
  };

  const handleBannerUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const uploadImage = async (file: File, folder: string) => {
      const reader = new FileReader();
      return new Promise<string>((resolve, reject) => {
        reader.onloadend = async () => {
          try {
            const idToken = await user?.getIdToken();
            const response = await apiFetch('/api/upload-media', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${idToken}`
              },
              body: JSON.stringify({
                dataBase64: reader.result,
                filename: file.name,
                mimeType: file.type,
                folder,
                userId: user?.uid
              })
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Upload failed');
            resolve(data.publicUrl);
          } catch (err) {
            reject(err);
          }
        };
        reader.readAsDataURL(file);
      });
    };

    uploadImage(file, 'banners').then(async (url) => {
        try {
            await saveProfile({ ...profile, coverUrl: url });
            if (user?.uid) {
                await updateProfile({ photoURL: avatarUrl, coverUrl: url });
            }
            showToast('Banner image updated successfully!');
        } catch (err) {
            console.error('Failed to save banner:', err);
        }
    }).catch(err => console.error('Failed to upload banner:', err));
  };

  return (
    <div className="relative min-h-screen bg-slate-950 text-white font-sans overflow-x-hidden pb-20">
      
      {/* 1. COVER BANNER */}
      <div className="relative h-48 sm:h-64 md:h-80 w-full bg-slate-900 overflow-hidden border-b border-white/10">
        <img
          src={coverUrl || undefined}
          alt="Artist Cover Banner"
          className="w-full h-full object-cover transition-opacity duration-300"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent" />

        {/* Change Banner Overlay Button (Upper Right of Banner) */}
        {isAdmin && (
          <div className="absolute top-2 right-2 sm:top-4 sm:right-4 z-20">
            <label 
              data-testid="user-profile-camera-button"
              className="px-3.5 py-1.5 bg-black/80 hover:bg-black text-white rounded-xl border border-white/20 text-xs font-mono flex items-center gap-2 cursor-pointer shadow-lg backdrop-blur-md transition-all hover:border-cyan-400"
            >
              <Camera size={14} className="text-cyan-400" />
              <span data-testid="camera-menu-option-banner">Change Banner</span>
              <input type="file" accept="image/*" className="hidden" onChange={handleBannerUpload} />
            </label>
          </div>
        )}


        {/* Overlaid Profile Info */}
        <div className="absolute bottom-4 left-4 sm:left-8 z-10 flex items-end gap-4 sm:gap-6">
          <div className="relative group/profile-avatar shrink-0">
            <div className="w-24 h-24 sm:w-32 sm:h-32 md:w-36 md:h-36 rounded-full border-4 border-slate-950 shadow-[0_0_25px_rgba(34,211,238,0.3)] bg-slate-900 shrink-0 aspect-square relative overflow-hidden flex items-center justify-center">
              <UserAvatar
                photoURL={avatarUrl}
                displayName={profile.artistBrand || user?.displayName}
                email={user?.email}
                size={144}
                className="w-full h-full border-none"
              />
              {isOwnProfile && (
                <label 
                  data-testid="user-profile-camera-button"
                  className="absolute inset-0 bg-black/60 opacity-0 group-hover/profile-avatar:opacity-100 group-focus-within/profile-avatar:opacity-100 transition-opacity flex flex-col items-center justify-center text-white cursor-pointer z-20"
                >
                  <Camera size={20} className="text-cyan-400 mb-1" />
                  <span 
                    data-testid="camera-menu-option-avatar"
                    className="text-[9px] font-mono uppercase font-bold"
                  >
                    Edit Photo
                  </span>
                  <input type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} />
                </label>
              )}
            </div>
          </div>

          <div className="space-y-1.5 pb-1">
            <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-white uppercase bg-black/60 backdrop-blur-md px-3 py-1 rounded-lg inline-block">
              {viewedProfile?.displayName || profile.artistBrand || 'Artist'}
            </h1>
            
            <div className="flex items-center gap-2 flex-wrap">
              <span className="bg-black/60 backdrop-blur-md text-slate-300 text-xs font-mono px-3 py-1 rounded-md">
                {viewedProfile?.username ? '@'+viewedProfile.username.replace(/^@+/, '') : profile.location || ''}
              </span>

              {activeUserId === 'To3u7iFmjIQ0adPbSrOqHGLDcor1' ? (
                <span className="text-cyan-300 text-xs font-bold">FOUNDER</span>
              ) : (isOwnProfile ? isArtistPro : ['artist','artist_vip'].includes((viewedProfile as any)?.badge)) ? (
                <span className="text-amber-300 text-xs font-bold">{(isOwnProfile ? isArtistVip : (viewedProfile as any)?.badge === 'artist_vip') ? 'ARTIST VIP' : 'ARTIST'}</span>
              ) : null}
            </div>
          </div>
        </div>
      </div>
      {isOwnProfile && <div className="max-w-7xl mx-auto px-5 py-3"><button title="Edit name and user tag" aria-label="Edit name and user tag" className="p-2 text-cyan-300" onClick={()=>{setIdentityName(viewedProfile?.displayName||user?.displayName||'');setIdentityTag(viewedProfile?.username||'');setIdentityError('');setEditingIdentity(true)}}><Edit3 size={20}/></button></div>}
      {editingIdentity&&<div role="dialog" aria-modal="true" aria-label="Edit profile identity" className="fixed inset-0 z-[100] bg-black/80 flex items-center justify-center p-5"><form className="bg-slate-900 p-6 rounded-xl space-y-4 w-full max-w-md" onSubmit={async e=>{e.preventDefault();setIdentitySaving(true);setIdentityError('');try{await updateProfile({displayName:identityName.trim(),username:identityTag});setEditingIdentity(false)}catch(e){setIdentityError((e as Error).message)}finally{setIdentitySaving(false)}}}>
      <h2 className="font-bold text-xl">Your name and tags</h2>
      <label className="block">Display name<input required maxLength={80} value={identityName} onChange={e=>setIdentityName(e.target.value)} className="block w-full p-3 bg-slate-800 rounded"/></label>
      <label className="block">User tag<input required value={identityTag} onChange={e=>setIdentityTag(e.target.value)} className="block w-full p-3 bg-slate-800 rounded"/></label>
      {identityError&&<p role="alert" className="text-red-300">{identityError}</p>}
      <div className="flex justify-end gap-5"><button type="button" onClick={()=>setEditingIdentity(false)}>Cancel</button><button disabled={identitySaving} className="text-cyan-300">{identitySaving?'Saving…':'Save'}</button></div>
      </form></div>}
      {/* Profile social links below banner (desktop and mobile) */}
      {profile.soundCloudUrl && (
        <div className="w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 flex justify-end items-center gap-2 py-2 sm:py-3">
          <a
            href={profile.soundCloudUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="p-2.5 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 rounded-xl transition-all shadow-md cursor-pointer flex items-center justify-center"
            title="Official SoundCloud"
            aria-label="Open official SoundCloud profile"
          >
            <ExternalLink size={16} />
          </a>
        </div>
      )}

      {/* 2. EXACT PROFILE TAB NAVIGATION ORDER */}
      <div className="bg-slate-950 border-b border-white/10 sticky top-12 z-30 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto min-w-0 px-3 sm:px-6 lg:px-8 flex flex-col items-stretch sm:flex-row sm:items-center justify-between gap-3 py-3">
          <nav className="flex min-w-0 items-center gap-2 overflow-x-auto scrollbar-none font-mono text-xs uppercase font-bold">
            {[
              { id: 'posts', label: 'Posts' },
              { id: 'reels', label: 'Reels' },
              { id: 'all', label: 'All' },
              { id: 'popular', label: 'Popular tracks' },
              { id: 'tracks', label: 'Tracks' },
              { id: 'albums', label: 'Albums' },
              { id: 'videos', label: `Videos (${profileMovies.length})` },
              { id: 'playlists', label: 'Playlists' },
              { id: 'reposts', label: 'Reposts' },
              ...(isVinylEligible ? [{ id: 'vinyl', label: 'Vinyl' }] : []),
              { id: 'about', label: 'About' },
            ].map((tab) => (
              <button
                key={tab.id}
                title={tab.label}
                aria-label={tab.label}
                aria-current={activeTab===tab.id ? 'page' : undefined}
                onClick={() => setActiveTab(tab.id as any)}
                className={`p-3 rounded-md transition-all cursor-pointer shrink-0 ${
                  activeTab === tab.id
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-sm'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`}
              >
                {React.createElement(({about:Info,posts:MessageSquare,reels:Film,all:Layers,popular:BarChart2,tracks:Music,albums:Disc,videos:Video,playlists:ListMusic,reposts:Repeat,vinyl:Disc} as Record<string,typeof Music>)[tab.id] || Music,{size:20})}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => navigate('/library?tab=stations')}
              className="px-3 py-1.5 bg-white/5 hover:bg-white/10 border border-white/15 rounded-md text-xs font-mono text-slate-200 flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Radio size={14} className="text-cyan-400" />
              <span>Station</span>
            </button>

            <button
              onClick={() => {
                if (navigator.clipboard) {
                  navigator.clipboard.writeText(window.location.origin+(viewedProfile?.profileSlug ? '/artists/'+encodeURIComponent(viewedProfile.profileSlug) : '/profile/'+encodeURIComponent(activeUserId)));
                  showToast('Profile URL copied to clipboard!');
                }
              }}
              className="px-3 py-1.5 bg-white/5 hover:bg-white/10 border border-white/15 rounded-md text-xs font-mono text-slate-200 flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Share2 size={14} className="text-cyan-400" />
              <span>Share</span>
            </button>

            {user && ownerUid !== user.uid && (
              <>


                <button
                  onClick={async () => {
                    // Follow state is synchronized from the shared account relationship.
                    try { await memberApi('activity', { action: isFollowing ? 'unfollow' : 'follow', targetUid: ownerUid }); } catch (e) { showToast((e as Error).message); }
                  }}
                  className="px-3 py-1.5 bg-purple-600/20 hover:bg-purple-600/40 border border-purple-500/40 rounded-md text-xs font-mono text-purple-200 flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <UserPlus size={14} className="text-purple-300" />
                  <span>{isFollowing ? 'Following' : 'Follow'}</span>
                </button>
              </>
            )}

            {isOwnProfile && (
              <button
                onClick={handleOpenSpotlight}
                className="px-3 py-1.5 bg-purple-600/30 hover:bg-purple-600/50 border border-purple-500/40 rounded-md text-xs font-mono text-purple-200 flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Sparkles size={14} className="text-purple-300" />
                <span>Edit Spotlight</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {toastMessage && (
        <div className="fixed bottom-24 right-6 z-50 p-4 bg-cyan-500 text-slate-950 font-mono text-xs font-bold rounded-xl shadow-2xl flex items-center gap-2 animate-bounce">
          <CheckCircle2 size={16} /> {toastMessage}
        </div>
      )}

      {/* 3. MAIN TAB CONTENT & SIDEBAR */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* PRIMARY COLUMN */}
          <div className="lg:col-span-8 space-y-8">

            {activeTab === 'about' && (<>            {/* BIOGRAPHY & ABOUT CARD */}
            <section className="py-3 space-y-4 max-w-3xl">
              <div className="flex justify-between items-center border-b border-white/10 pb-2">
                <h4 className="text-xs font-bold uppercase text-slate-300">
                  About
                </h4>
                {isOwnProfile && !isEditingAbout && (
                  <button onClick={() => { setAboutText(viewedProfile?.about || (activeUserId === profile.ownerUid ? profile.biography : '') || ''); setIsEditingAbout(true); }} className="text-slate-500 hover:text-white">
                    <Edit3 size={14} />
                  </button>
                )}
              </div>
              {isEditingAbout ? (
                <div className="space-y-2">
                  <textarea
                    value={aboutText}
                    onChange={(e) => setAboutText(e.target.value)}
                    className="w-full bg-slate-800 p-2 rounded text-xs text-white h-24"
                  />
                  <div className="flex gap-2 justify-end">
                    <button onClick={() => setIsEditingAbout(false)} className="text-[10px] text-slate-500 hover:text-white uppercase font-bold">Cancel</button>
                    <button onClick={async () => {
                      if (activeUserId === profile.ownerUid && isAdmin) {
                        await saveProfile({ ...profile, biography: aboutText });
                      }
                      await updateProfile({ about: aboutText });
                      setIsEditingAbout(false);
                      showToast('About updated successfully!');
                    }} className="text-[10px] text-cyan-400 hover:text-white uppercase font-bold">Save</button>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-line">
                  {viewedProfile?.about || (activeUserId === profile.ownerUid ? profile.biography : '') || (isOwnProfile ? 'Tell the world about yourself.' : 'This user has not added an about section yet.')}
                </p>
              )}
            </section>
</>)}
            {activeTab === 'posts' && activeUserId && <Feed ownerUid={activeUserId}/> }
            {activeTab === 'reels' && activeUserId && <Feed ownerUid={activeUserId} reelsOnly/>}
            {/* TAB 1: ALL */}
            {activeTab === 'all' && (
              <div className="space-y-8">
                
                {/* 1. SPOTLIGHT SECTION (MAX 5 ITEMS) */}
                <div className="bg-slate-900/60 border border-white/10 rounded-2xl p-5 shadow-xl space-y-4">
                  <div className="flex items-center justify-between border-b border-white/10 pb-3">
                    <h3 className="text-sm font-mono uppercase font-bold text-slate-200 tracking-wider flex items-center gap-2">
                      <Sparkles size={16} className="text-cyan-400" /> Spotlight ({spotlightItems.length}/5)
                    </h3>
                  </div>

                  {spotlightItems.length > 0 ? (
                    <div className="space-y-4">
                      {/* Featured Spotlight Header Item */}
                      {spotlightItems[0] && (
                        <div className="flex flex-col sm:flex-row gap-4 items-start bg-black/40 p-4 rounded-xl border border-white/5">
                          <div className="w-28 h-28 sm:w-36 sm:h-36 rounded-lg overflow-hidden shrink-0 border border-white/10 relative group shadow-lg">
                            {spotlightItems[0].coverArtwork ? (
                              <img
                                src={spotlightItems[0].coverArtwork}
                                alt={spotlightItems[0].title}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                              />
                            ) : (
                              <NeutralArtworkPlaceholder iconSize={32} />
                            )}
                            <button
                              onClick={() => {
                                const found = publishedCatalog.find(c => c.id === spotlightItems[0].id);
                                if (found) {
                                  if (found.releaseType === 'Album' || found.releaseType === 'EP') {
                                    playEntireAlbum(found);
                                  } else {
                                    handlePlayTrackWithAnalytics(found);
                                  }
                                }
                              }}
                              className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white cursor-pointer"
                            >
                              <Play size={32} className="fill-white" />
                            </button>
                          </div>

                          <div className="flex-1 min-w-0 space-y-1">
                            <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                              <span className="font-bold text-white uppercase">{viewedProfile?.displayName || profile.artistBrand || 'Artist'}</span>
                              <span className="text-cyan-400 font-bold uppercase">{spotlightItems[0].type}</span>
                            </div>
                            
                            <h4 className="text-base font-bold text-white truncate">{spotlightItems[0].title}</h4>
                            <p className="text-xs font-mono text-slate-400">
                              {spotlightItems[0].subtitle || 'Featured Spotlight Release'}
                            </p>

                            <WaveformVisualizer 
                              isPlaying={currentTrack?.id === spotlightItems[0].id && isPlaying} 
                            />
                          </div>
                        </div>
                      )}

                      {/* Remaining Spotlight List */}
                      {spotlightItems.length > 1 && (
                        <div className="divide-y divide-white/5 bg-slate-950/60 border border-white/5 rounded-xl overflow-hidden font-mono text-xs">
                          {spotlightItems.slice(1, 5).map((item, idx) => (
                            <div
                              key={`sp-item-${item.id}-${idx}`}
                              onClick={() => {
                                const found = publishedCatalog.find(c => c.id === item.id);
                                if (found) {
                                  if (found.releaseType === 'Album' || found.releaseType === 'EP') {
                                    playEntireAlbum(found);
                                  } else {
                                    handlePlayTrackWithAnalytics(found);
                                  }
                                }
                              }}
                              className="p-3 flex items-center justify-between gap-3 hover:bg-white/5 transition-colors cursor-pointer group"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <span className="text-slate-500 font-bold w-4 shrink-0">{idx + 2}</span>
                                {item.coverArtwork ? (
                                  <img src={item.coverArtwork} alt="" className="w-8 h-8 rounded shrink-0 object-cover" />
                                ) : (
                                  <div className="w-8 h-8 rounded shrink-0 bg-slate-800 flex items-center justify-center">
                                    <Music size={14} className="text-slate-600" />
                                  </div>
                                )}
                                <span className="text-slate-200 group-hover:text-cyan-300 truncate font-bold">{item.title}</span>
                              </div>
                              <span className="text-cyan-400 text-[10px] font-bold uppercase">{item.type}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="p-8 text-center text-slate-400 font-mono text-xs">
                      {isAdmin ? (
                        <div className="space-y-2">
                          <p>No spotlight items configured yet.</p>
                          <p className="text-slate-500 text-[11px]">Use the Edit Spotlight button in the profile action bar to pin items.</p>
                        </div>
                      ) : (
                        <p>No spotlight items currently pinned by artist.</p>
                      )}
                    </div>
                  )}
                </div>

                {/* 2. RECENT TRACKS SECTION (SINGLE-COLUMN FULL-WIDTH LIST) */}
                <div className="space-y-4 w-full">
                  <h3 className="text-sm font-mono uppercase font-bold text-slate-200 tracking-wider flex items-center gap-2">
                    <Disc size={16} className="text-cyan-400" /> RECENT
                  </h3>

                  <div className="flex flex-col space-y-3 w-full">
                    {recentTracks.map((track, rIdx) => (
                      <div
                        key={`recent-${track.id || rIdx}`}
                        className="w-full bg-slate-900/60 border border-white/10 hover:border-cyan-500/40 rounded-xl p-3 sm:p-4 flex items-center justify-between gap-4 transition-all group shadow-md"
                      >
                        <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1">
                          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-lg overflow-hidden shrink-0 border border-white/10 relative bg-slate-800">
                            {track.coverArtwork ? (
                              <img 
                                src={track.coverArtwork} 
                                alt={track.songTitle} 
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform" 
                              />
                            ) : (
                              <NeutralArtworkPlaceholder iconSize={16} />
                            )}
                            <button
                              type="button"
                              onClick={() => handlePlayTrackWithAnalytics(track)}
                              className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-cyan-400 cursor-pointer"
                              title={`Play ${track.songTitle}`}
                            >
                              <Play size={20} className="fill-cyan-400 ml-0.5" />
                            </button>
                          </div>

                          <div className="min-w-0 flex-1 space-y-0.5">
                            <button type="button" onClick={() => navigate(`/tracks/${slugifyWithId(track.songTitle || '', track.id)}`)} className="text-sm font-bold text-white truncate group-hover:text-cyan-300 transition-colors text-left">
                              {track.songTitle}
                            </button>
                            <p className="text-xs font-mono text-slate-400 truncate">
                              {viewedProfile?.displayName || profile.artistBrand || 'Artist'} {track.album ? `• ${track.album}` : ''}
                            </p>
                            {track.genre && (
                              <span className="inline-block text-[10px] font-mono text-cyan-400/80 bg-cyan-500/10 px-2 py-0.5 rounded border border-cyan-500/20">
                                {track.genre}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <span className="text-xs font-mono text-slate-500 hidden sm:inline-block">
                            {track.releaseDate || ''}
                          </span>
                          <button
                            type="button"
                            onClick={() => handlePlayTrackWithAnalytics(track)}
                            className="w-9 h-9 rounded-full bg-cyan-500/20 hover:bg-cyan-500 text-cyan-300 hover:text-black border border-cyan-500/40 flex items-center justify-center transition-all cursor-pointer shadow-sm"
                            title={`Play ${track.songTitle}`}
                          >
                            <Play size={16} className="fill-current ml-0.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

              </div>
            )}

            {/* TAB 2: POPULAR TRACKS */}
            {activeTab === 'popular' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-white/10 pb-3 font-mono">
                  <h3 className="text-sm uppercase font-bold text-slate-200 tracking-wider flex items-center gap-2">
                    <Sparkles size={16} className="text-amber-400" /> Popular Tracks (Listened by Other Users)
                  </h3>
                </div>

                {loadingPopularity ? (
                  <div className="p-12 text-center text-cyan-400 font-mono text-xs animate-pulse">
                    Calculating user play counts...
                  </div>
                ) : popularTracks.length > 0 ? (
                  <div className="divide-y divide-white/5 bg-slate-900/60 border border-white/10 rounded-2xl overflow-hidden font-mono text-xs">
                    {popularTracks.map(({ track, playCount }, idx) => (
                      <div
                        key={`pop-${track.id}`}
                        className="p-4 flex items-center justify-between gap-4 hover:bg-white/5 transition-colors group"
                      >
                        <div className="flex items-center gap-4 min-w-0">
                          <span className="text-slate-500 font-bold w-6 shrink-0 text-center">{idx + 1}</span>
                          {track.coverArtwork ? (
                            <img src={track.coverArtwork} alt="" className="w-12 h-12 rounded-lg object-cover shrink-0 border border-white/10" />
                          ) : (
                            <div className="w-12 h-12 rounded-lg bg-slate-800 flex items-center justify-center shrink-0 border border-white/10">
                              <Music size={18} className="text-slate-600" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <button type="button" onClick={() => navigate(`/tracks/${slugifyWithId(track.songTitle || '', track.id)}`)} className="font-bold text-white group-hover:text-cyan-300 truncate text-sm text-left">{track.songTitle}</button>
                            <p className="text-[11px] text-slate-400 truncate">{track.album || 'Single'}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="px-3 py-1 bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 rounded-full font-bold">
                            {playCount} {playCount === 1 ? 'play' : 'plays'}
                          </span>
                          <button type="button" aria-label={`Play ${track.songTitle}`} onClick={() => handlePlayTrackWithAnalytics(track)} className="p-2 rounded-full text-cyan-300 hover:bg-cyan-500/20"><Play size={16} /></button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-12 bg-slate-900/40 border border-white/10 rounded-2xl text-center space-y-2 font-mono text-xs">
                    <AlertCircle size={28} className="mx-auto text-slate-500" />
                    <p className="text-slate-300 font-bold">No listening activity recorded from other users yet.</p>
                    <p className="text-slate-500 text-[11px]">
                      Popularity rankings are determined strictly by genuine plays from other listeners on GR Studios AI.
                    </p>
                  </div>
                )}
              </div>
            )}


            {/* TAB 3: TRACKS */}
            {activeTab === 'tracks' && (
              <div className="space-y-4 font-mono">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <h3 className="text-sm uppercase font-bold text-slate-200 tracking-wider flex items-center gap-2">
                    <Music size={16} className="text-cyan-400" /> All Uploaded Tracks ({tracksList.length})
                  </h3>
                </div>

                <div className="divide-y divide-white/5 bg-slate-900/60 border border-white/10 rounded-2xl overflow-hidden text-xs">
                  {tracksList.map((track, idx) => (
                    <div
                      key={`track-row-${track.id}`}
                      className="p-3.5 flex items-center justify-between gap-3 hover:bg-white/5 transition-colors group"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <span className="text-slate-500 font-bold w-6 shrink-0 text-center">{idx + 1}</span>
                        {track.coverArtwork ? (
                          <img src={track.coverArtwork} alt="" className="w-10 h-10 rounded object-cover shrink-0 border border-white/10" />
                        ) : (
                          <div className="w-10 h-10 rounded bg-slate-800 flex items-center justify-center shrink-0 border border-white/10">
                            <Music size={14} className="text-slate-600" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <button type="button" onClick={() => navigate(`/tracks/${slugifyWithId(track.songTitle || '', track.id)}`)} className="font-bold text-white group-hover:text-cyan-300 truncate text-xs text-left">{track.songTitle}</button>
                          <p className="text-[10px] text-slate-400 truncate">{track.album || 'Single'} • {track.genre || 'Music'}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0 text-[11px] text-slate-400">
                        <span>{track.releaseDate || '2026'}</span>
                        <button aria-label={`Play ${track.songTitle}`} className="p-1.5 hover:bg-white/10 rounded-lg text-cyan-400" onClick={() => handlePlayTrackWithAnalytics(track)}>
                          <Play size={16} />
                        </button>
                        {(ownerUid === user?.uid) && (
                          <>
                            <button 
                              className="p-1.5 hover:bg-white/10 rounded-lg text-slate-400" 
                              onClick={() => { setEditingTrack(track); setIsEditTrackModalOpen(true); }}
                              title="Edit track properties"
                            >
                              <Edit3 size={16} />
                            </button>
                            {track.isAlbumTrack ? (
                              <div className="p-1.5 text-slate-600" title="This track is part of an album. Edit the album to manage it.">
                                <Trash2 size={16} className="opacity-30" />
                              </div>
                            ) : (
                              <button 
                                className="p-1.5 hover:bg-white/10 rounded-lg text-red-400" 
                                onClick={() => {
                                   const bucket = track.audioUrl?.includes('albums.') ? 'albums' : 'music';
                                   const objectKey = track.audioUrl?.split('.shop/')?.[1];
                                   handleDeleteTrack(track.id, track.songTitle, bucket, objectKey);
                                }}
                                title="Permanently delete standalone track"
                              >
                                <Trash2 size={16} />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            
            {isEditTrackModalOpen && editingTrack && (
              <EditTrackModal 
                track={editingTrack}
                isOpen={isEditTrackModalOpen}
                onClose={() => setIsEditTrackModalOpen(false)}
                onSave={refreshCatalog}
                onDelete={refreshCatalog}
                albumsList={albumsList}
              />
            )}

            {/* TAB 4: ALBUMS (DISPLAYING COMPLETE ORDERED TRACKLISTS) */}
            {activeTab === 'albums' && (
              <div className="space-y-6 font-mono">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <h3 className="text-sm uppercase font-bold text-slate-200 tracking-wider flex items-center gap-2">
                    <Disc size={16} className="text-purple-400" /> Discography &amp; Albums ({albumsList.length})
                  </h3>
                </div>

                {albumsList.length > 0 ? (
                  <div className="space-y-6">
                    {albumsList.map((album, aIdx) => (
                      <div
                        key={`album-card-${album.id || aIdx}`}
                        className="bg-slate-900/70 border border-purple-500/20 rounded-2xl p-5 shadow-xl space-y-4"
                      >
                        <div className="flex flex-col sm:flex-row gap-5 items-start">
                          <img
                            src={album.coverArtwork || undefined}
                            alt=""
                            className="w-32 h-32 sm:w-40 sm:h-40 rounded-xl object-cover border border-white/10 shadow-lg shrink-0"
                            onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                          />
                          {!album.coverArtwork && <div className="w-32 h-32 sm:w-40 sm:h-40 rounded-xl bg-slate-800 flex items-center justify-center shrink-0 border border-white/10 shadow-lg"><Disc size={40} className="text-slate-600" /></div>}

                          <div className="flex-1 min-w-0 space-y-2">
                              <div className="flex justify-between items-start">
                                <span className="px-2.5 py-0.5 bg-purple-500/20 text-purple-300 border border-purple-500/30 rounded text-[10px] uppercase font-bold">
                                  OFFICIAL ALBUM RELEASE
                                </span>
                                {(ownerUid === user?.uid) && (
                                  <div className="flex items-center gap-1">
                                    <button className="p-1.5 hover:bg-white/10 rounded-lg text-slate-400" onClick={() => { setEditingAlbum(album); setIsEditAlbumModalOpen(true); }}>
                                      <Edit3 size={16} />
                                    </button>
                                    <button className="p-1.5 hover:bg-white/10 rounded-lg text-red-400" onClick={() => handleDeleteAlbum(album.id, album.songTitle)}>
                                      <Trash2 size={16} />
                                    </button>
                                  </div>
                                )}
                             </div>

                            <button type="button" onClick={() => navigate(`/albums/${slugifyWithId(album.songTitle || '', album.id)}`)} className="text-xl font-bold text-white truncate text-left hover:text-purple-300">{album.songTitle}</button>
                            <p className="text-xs text-slate-400">{album.genre || 'Electronic'} • Released {album.releaseDate || '2026'}</p>
                            <p className="text-xs text-slate-300 leading-relaxed line-clamp-2">{album.description}</p>
                            
                            <div className="pt-2">
                              <button
                                onClick={() => playEntireAlbum(album)}
                                className="px-4 py-2 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold rounded-xl font-mono text-[10px] uppercase tracking-wider flex items-center gap-2 shadow-lg transition-all transform hover:scale-105 cursor-pointer"
                              >
                                <Play size={14} className="fill-current" />
                                <span>Play Album</span>
                              </button>
                            </div>
                          </div>
                        </div>
                        
                        {/* COMPLETE ORDERED TRACKLIST */}
                        <div className="pt-3 border-t border-white/10 space-y-2">
                          <span className="text-slate-400 text-[11px] uppercase font-bold block">
                            Album Tracklist ({album.tracks?.length || 1} tracks)
                          </span>

                          <div className="divide-y divide-white/5 bg-black/40 rounded-xl overflow-hidden text-xs">
                            {album.tracks && album.tracks.length > 0 ? (
                              album.tracks.map((t: any, tIdx: number) => (
                                <div
                                  key={`atrack-${t.id || tIdx}`}
                                  onClick={() =>
                                    handlePlayTrackWithAnalytics({
                                      id: t.id || `atrack-${tIdx}`,
                                      songTitle: t.title || t.songTitle || `Track ${tIdx + 1}`,
                                      album: album.songTitle,
                                      audioUrl: t.audioUrl || album.coverArtwork,
                                      coverArtwork: album.coverArtwork,
                                    } as any)
                                  }
                                  className="p-3 flex items-center justify-between gap-3 hover:bg-white/5 transition-colors cursor-pointer group"
                                >
                                  <div className="flex items-center gap-3 min-w-0">
                                    <span className="text-slate-500 font-bold w-5 shrink-0 text-center">{t.trackNumber || tIdx + 1}</span>
                                    <span className="text-slate-200 group-hover:text-cyan-300 font-bold truncate">
                                      {t.title || t.songTitle || `Track ${tIdx + 1}`}
                                    </span>
                                  </div>
                                  <Play size={14} className="text-slate-500 group-hover:text-cyan-400 shrink-0" />
                                </div>
                              ))
                            ) : (
                              <div
                                onClick={() => handlePlayTrackWithAnalytics(album)}
                                className="p-3 flex items-center justify-between gap-3 hover:bg-white/5 cursor-pointer"
                              >
                                <span className="font-bold text-slate-200">1. {album.songTitle}</span>

                                <Play size={14} className="text-slate-400" />
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                    
                    {isEditAlbumModalOpen && editingAlbum && (
                      <EditAlbumModal 
                        album={editingAlbum}
                        isOpen={isEditAlbumModalOpen}
                        onClose={() => setIsEditAlbumModalOpen(false)}
                        onSave={refreshCatalog}
                        onDelete={() => {
                            setIsEditAlbumModalOpen(false);
                            const bucket = editingAlbum.coverArtwork?.includes('albums.') ? 'albums' : 'music';
                            const objectKey = editingAlbum.coverArtwork?.split('.shop/')?.[1];
                            handleDeleteAlbum(editingAlbum.id, editingAlbum.name, bucket, objectKey);
                        }}
                      />
                    )}

                  </div>
                ) : (
                  <div className="p-12 text-center text-slate-400 text-xs">
                    No albums created yet.
                  </div>
                )}
              </div>
            )}

            {/* TAB 4.5: VIDEOS */}
            {activeTab === 'videos' && (
              <div className="space-y-6 font-mono">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <div className="flex items-center gap-2">
                    <Film size={18} className="text-cyan-400" />
                    <h3 className="text-sm font-black uppercase text-slate-200 tracking-wider">
                      Videos &amp; Cinema ({profileMovies.length})
                    </h3>
                  </div>
                </div>

                {profileMovies.length === 0 ? (
                  <div className="p-12 text-center text-slate-400 bg-slate-900/60 border border-white/10 rounded-2xl space-y-2">
                    <Film size={36} className="mx-auto text-cyan-400/40" />
                    <p className="text-xs">No video releases uploaded yet.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {profileMovies.map((movie) => (
                      <div
                        key={`profile-movie-${movie.id}`}
                        className="bg-slate-950 border border-white/10 hover:border-cyan-500/40 rounded-2xl overflow-hidden transition-all group shadow-xl flex flex-col justify-between"
                      >
                        <div className="relative h-48 bg-black overflow-hidden">
                          {movie.posterUrl ? (
                            <img
                              src={movie.posterUrl}
                              alt={movie.title}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                            />
                          ) : (
                            <div className="w-full h-full bg-slate-900 flex items-center justify-center">
                              <Video size={32} className="text-cyan-400/60" />
                            </div>
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-transparent" />

                          <button
                            onClick={() => {
                              playTrack({
                                id: movie.id,
                                songTitle: movie.title,
                                album: 'GR Studios AI Cinema',
                                releaseType: 'Promotional',
                                releaseDate: movie.releaseDate,
                                genre: movie.genre,
                                musicStyle: 'Movie / Film',
                                description: movie.synopsis,
                                lyricsStatus: 'Vocal / Beatbox',
                                videoUrl: movie.videoUrl,
                                mediaType: 'video',
                                coverArtwork: movie.posterUrl,
                                explicit: false,
                                copyright: '© 2026 GR Studios AI',
                                credits: movie.director || 'GR Studios AI',
                                published: true,
                                displayOrder: 1,
                              });
                            }}
                            className="absolute inset-0 m-auto w-12 h-12 rounded-full bg-gradient-to-r from-cyan-500 to-purple-600 text-slate-950 flex items-center justify-center shadow-2xl group-hover:scale-110 transition-transform cursor-pointer"
                          >
                            <Play size={20} className="fill-current ml-0.5" />
                          </button>
                        </div>

                        <div className="p-4 space-y-1.5 flex-1">
                          <span className="text-[10px] text-cyan-400 font-bold uppercase">{movie.genre || 'Cinema'}</span>
                          <h4 className="text-sm font-bold text-white group-hover:text-cyan-300 transition-colors">{movie.title}</h4>
                          <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">{movie.synopsis}</p>
                        </div>

                        <div className="p-3 bg-slate-900/60 border-t border-white/5 flex items-center justify-between text-[10px] text-slate-400">
                          <span>Director: {movie.director || 'GR Studios AI'}</span>
                          <span>{movie.runtime}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 5: PLAYLISTS (WITH CONVERT TO ALBUM ACTION) */}
            {activeTab === 'playlists' && (
              <div className="space-y-6 font-mono">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <h3 className="text-sm uppercase font-bold text-slate-200 tracking-wider flex items-center gap-2">
                    <ListMusic size={16} className="text-cyan-400" /> Managed Playlists ({playlists.length})
                  </h3>
                </div>

                {playlists.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {playlists.map((pl, pIdx) => (
                      <div
                        key={`playlist-${pl.id || pIdx}`}
                        className="bg-slate-900/60 border border-white/10 rounded-2xl p-4 space-y-3 hover:border-cyan-500/30 transition-all flex flex-col justify-between"
                      >
                        <div className="flex gap-4 items-start">
                          {pl.coverArtwork || pl.imageUrl ? (
                            <img
                              src={pl.coverArtwork || pl.imageUrl}
                              alt=""
                              className="w-20 h-20 rounded-xl object-cover border border-white/10 shrink-0"
                            />
                          ) : (
                            <div className="w-20 h-20 rounded-xl bg-slate-800 flex items-center justify-center shrink-0 border border-white/10">
                              <ListMusic size={24} className="text-slate-600" />
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <span className="text-[10px] text-cyan-400 uppercase font-bold block">User Playlist</span>
                            <button type="button" onClick={() => navigate(`/playlists/${slugifyWithId(pl.title || pl.name || '', pl.id)}`)} className="text-sm font-bold text-white truncate text-left hover:text-cyan-300">{pl.title || pl.name}</button>
                            <p className="text-xs text-slate-400">{pl.tracks?.length || 0} Tracks</p>
                          </div>
                        </div>

                        {/* Convert Playlist to Album Action Button */}
                        <div className="pt-2 border-t border-white/10 flex items-center justify-between">
                          <span className="text-[10px] text-slate-500">Distinct playlist collection</span>
                          <div className="flex items-center gap-2">
                             {(ownerUid === user?.uid) && (
                               <>
                                 <button
                                   onClick={() => setConvertingPlaylist(pl)}
                                   className="px-3 py-1.5 bg-purple-600/30 hover:bg-purple-600/50 border border-purple-500/40 text-purple-200 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
                                 >
                                   <Disc size={12} /> Convert to Album
                                 </button>
                                 <button
                                   onClick={() => handleDeletePlaylist(pl.id, pl.title || pl.name)}
                                   className="p-1.5 hover:bg-white/10 rounded-lg text-red-400"
                                   title="Delete Playlist"
                                 >
                                   <Trash2 size={16} />
                                 </button>
                               </>
                             )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-12 text-center text-slate-400 text-xs">
                    No user playlists created yet.
                  </div>
                )}
              </div>
            )}

            {/* TAB 6: REPOSTS */}
            {activeTab === 'reposts' && (
              <div className="space-y-4 font-mono">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <h3 className="text-sm uppercase font-bold text-slate-200 tracking-wider flex items-center gap-2">
                    <Repeat size={16} className="text-emerald-400" /> Reposted Music ({reposts.length})
                  </h3>
                </div>

                {reposts.length > 0 ? (
                  <div className="space-y-3">
                    {reposts.map((rep, rIdx) => (
                      <div
                        key={`repost-${rep.id || rIdx}`}
                        className="bg-slate-900/60 border border-white/10 rounded-2xl p-4 flex items-center justify-between gap-4"
                      >
                        <div className="flex items-center gap-4 min-w-0">
                          {rep.coverArtwork ? (
                            <img
                              src={rep.coverArtwork}
                              alt=""
                              className="w-12 h-12 rounded-lg object-cover shrink-0 border border-white/10"
                            />
                          ) : (
                            <div className="w-12 h-12 rounded-lg bg-slate-800 flex items-center justify-center shrink-0 border border-white/10">
                              <Repeat size={18} className="text-slate-600" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-[11px] text-emerald-400 font-bold">
                              <Repeat size={12} /> Reposted from {rep.originalCreatorName || 'GR Studios Artist'}
                            </div>
                            <h4 className="text-sm font-bold text-white truncate">{rep.trackTitle || rep.title || 'Reposted Release'}</h4>
                          </div>
                        </div>

                        <button
                          onClick={() => handleUnrepost(rep.id)}
                          className="px-3 py-1 bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 border border-white/10 rounded-lg text-xs cursor-pointer transition-colors"
                        >
                          Unrepost
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-12 text-center text-slate-400 text-xs">
                    No reposted tracks or albums.
                  </div>
                )}
              </div>
            )}

            {/* TAB 7: VINYL (RESTRICTED TO ELIGIBLE ACCOUNTS) */}
            {activeTab === 'vinyl' && isVinylEligible && (
              <div className="space-y-6 font-mono">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <h3 className="text-sm uppercase font-bold text-amber-300 tracking-wider flex items-center gap-2">
                    <Disc size={16} className="text-amber-400" /> Vinyl Pressings &amp; Masters ({vinylReleases.length})
                  </h3>
                  {isAdmin && (
                    <button
                      onClick={() => setIsVinylModalOpen(true)}
                      className="px-3.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl text-xs flex items-center gap-1.5 cursor-pointer shadow-md"
                    >
                      <Plus size={14} /> Add Vinyl Pressing
                    </button>
                  )}
                </div>

                {vinylReleases.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {vinylReleases.map((v, vIdx) => (
                      <div
                        key={`vinyl-${v.id || vIdx}`}
                        className="bg-slate-900/80 border border-amber-500/30 rounded-2xl p-5 shadow-xl space-y-3"
                      >
                        <div className="flex gap-4 items-start">
                          {v.artworkUrl ? (
                            <img
                              src={v.artworkUrl}
                              alt=""
                              className="w-24 h-24 rounded-xl object-cover border border-amber-500/30 shadow-md shrink-0"
                            />
                          ) : (
                            <div className="w-24 h-24 rounded-xl bg-slate-800 flex items-center justify-center shrink-0 border border-amber-500/30 shadow-md">
                              <Disc size={32} className="text-slate-600" />
                            </div>
                          )}
                          <div className="min-w-0 space-y-1">
                            <span className="px-2 py-0.5 bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded text-[9px] font-bold uppercase">
                              {v.status || 'LIMITED EDITION VINYL'}
                            </span>
                            <h4 className="text-sm font-bold text-white truncate">{v.title}</h4>
                            <p className="text-xs text-amber-400 font-bold">${v.price || '29.99'} USD</p>
                            <p className="text-[11px] text-slate-400">{v.pressingQuantity || 500} Pressings</p>
                          </div>
                        </div>

                        {v.description && (
                          <p className="text-xs text-slate-300 leading-relaxed border-t border-white/10 pt-2">{v.description}</p>
                        )}

                        {v.preorderUrl && (
                          <a
                            href={v.preorderUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-full py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <ExternalLink size={14} /> Order Vinyl Edition
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-12 text-center text-slate-400 text-xs space-y-2">
                    <Disc size={32} className="mx-auto text-amber-400/50" />
                    <p className="text-slate-200 font-bold">No Vinyl releases added yet.</p>
                    <p className="text-slate-500">As an Artist Pro / Verified Creator, you can add limited physical vinyl pressings and pre-orders here.</p>
                  </div>
                )}
              </div>
            )}

          </div>

          {/* SIDEBAR COLUMN */}
          <div className="lg:col-span-4 space-y-6 font-mono">
            
            {/* ANALYTICS */}
            <div className="bg-slate-900/70 border border-white/10 rounded-2xl p-5 shadow-xl space-y-3">
              <div className="space-y-1">
                <span className="text-xs text-slate-400 block font-bold">Hey {viewedProfile?.displayName || profile.artistBrand || 'Artist'}, platform activity:</span>
                <span className="text-[10px] text-cyan-400 uppercase tracking-widest font-bold">LIVE STATS</span>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10 text-center">
                <div className="bg-black/40 p-2 rounded-lg border border-white/5">
                  <span className="text-[10px] text-slate-400 block">Catalog</span>
                  <span className="text-sm font-bold text-cyan-400">{publishedCatalog.length}</span>
                </div>
                <div className="bg-black/40 p-2 rounded-lg border border-white/5">
                  <span className="text-[10px] text-slate-400 block">Albums</span>
                  <span className="text-sm font-bold text-purple-400">{albumsList.length}</span>
                </div>
                <div className="bg-black/40 p-2 rounded-lg border border-white/5">
                  <span className="text-[10px] text-slate-400 block">Vinyl</span>
                  <span className="text-sm font-bold text-amber-400">{vinylReleases.length}</span>
                </div>
              </div>
            </div>

            {/* FAN SUPPORT */}
            <div className="bg-gradient-to-br from-slate-900 via-purple-950/40 to-slate-950 border border-purple-500/30 rounded-2xl p-5 shadow-xl space-y-3 relative">
              <div className="flex items-center justify-between">
                <span className="text-[9px] uppercase font-bold px-2 py-0.5 bg-purple-500/20 text-purple-300 border border-purple-500/40 rounded inline-block">
                  FAN SUPPORT
                </span>

                <Link
                  to="/support"
                  className="p-2 bg-purple-500/20 hover:bg-purple-500/40 border border-purple-500/40 text-purple-300 hover:text-white rounded-xl transition-all shadow-md flex items-center justify-center cursor-pointer active:scale-95 focus:outline-none focus:ring-2 focus:ring-purple-400"
                  title="Fan Support"
                  aria-label="Fan Support"
                >
                  <BarChart2 size={16} />
                </Link>
              </div>

              <h4 className="text-sm font-black uppercase text-white flex items-center gap-2">
                <Heart size={16} className="text-rose-500 fill-rose-500" /> Support {viewedProfile?.displayName || profile.artistBrand || 'Artist'}
              </h4>

              <p className="text-xs text-slate-300 leading-relaxed">
                Fans can support music creators directly on GR Studios AI. Share your official music profile link!
              </p>

              <button
                onClick={() => {
                  if (navigator.clipboard) {
                    navigator.clipboard.writeText(window.location.origin+(viewedProfile?.profileSlug ? '/artists/'+encodeURIComponent(viewedProfile.profileSlug) : '/profile/'+encodeURIComponent(activeUserId)));
                    showToast('Profile URL copied to clipboard!');
                  }
                }}
                className="w-full py-2 bg-white text-slate-950 hover:bg-slate-200 font-bold text-xs rounded-xl transition-all shadow-lg cursor-pointer"
              >
                Share Profile
              </button>
            </div>


          </div>

        </div>
      </div>

      {/* MODALS */}
      <SpotlightEditorModal
        isOpen={isSpotlightModalOpen}
        onClose={handleCloseSpotlight}
        availableTracks={publishedCatalog}
        availableAlbums={albumsList}
        currentSpotlight={spotlightItems}
        onSaveSpotlight={async (items) => {
          await handleSaveSpotlight(items);
          handleCloseSpotlight();
        }}
      />

      <ConvertPlaylistModal
        isOpen={!!convertingPlaylist}
        onClose={() => setConvertingPlaylist(null)}
        playlist={convertingPlaylist}
        onConfirmConvert={handleConfirmConvertPlaylist}
      />

      <VinylReleaseModal
        isOpen={isVinylModalOpen}
        onClose={() => setIsVinylModalOpen(false)}
        onSaveVinyl={handleSaveVinylRelease}
      />

      <DeleteConfirmationDialog 
          isOpen={deleteConfirmation.isOpen}
          onClose={() => setDeleteConfirmation({...deleteConfirmation, isOpen: false})}
          onConfirm={handleConfirmDelete}
          title={`Delete ${deleteConfirmation.type === 'track' ? 'Track' : deleteConfirmation.type === 'album' ? 'Album' : 'Playlist'}`}
          message={`Are you sure you want to delete the ${deleteConfirmation.type} "${deleteConfirmation.title}"? This action cannot be undone.`}
          isDeleting={isDeleting}
      />

    </div>
  );
}
