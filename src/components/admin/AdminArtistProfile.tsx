import { apiFetch } from "../../../../packages/api-client/index.mjs";
import React, { useState, useEffect } from 'react';
import { Save, RefreshCcw, User, Check, Upload, ImageIcon, ExternalLink, Globe, Mail, MessageSquare, Music } from 'lucide-react';
import { useArtist } from '../../contexts/ArtistContext';
import { ArtistProfile } from '../../types/artist';
import { supabase } from '../../lib/supabase';

export const AdminArtistProfile: React.FC = () => {
  const { profile, saveProfile } = useArtist();
  const [formData, setFormData] = useState<ArtistProfile>(profile);
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [avatarProgress, setAvatarProgress] = useState(0);
  const [coverProgress, setCoverProgress] = useState(0);

  useEffect(() => {
    setFormData(profile);
  }, [profile]);

  const uploadToStorage = async (file: File, folder: string, setProgress: (p: number) => void): Promise<string> => {
    const reader = new FileReader();
    return new Promise<string>((resolve, reject) => {
        reader.onloadend = async () => {
            try {
                // Import getAuth here
                const { getAuth } = await import('firebase/auth');
                const auth = getAuth();
                const user = auth.currentUser;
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
                        folder: folder.includes('avatars') ? 'avatars' : 'banners',
                        userId: user?.uid
                    })
                });
                const data = await response.json();
                if (!response.ok) throw new Error(data.error || 'Upload failed');
                setProgress(100);
                resolve(data.publicUrl);
            } catch (err) {
                reject(err);
            }
        };
        reader.readAsDataURL(file);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedSuccess(false);
    setSaveError(null);
    setAvatarProgress(0);
    setCoverProgress(0);

    try {
      let finalPhotoUrl = formData.photoUrl || '';
      let finalCoverUrl = formData.coverUrl || '';

      if (avatarFile) {
        finalPhotoUrl = await uploadToStorage(avatarFile, 'artist/avatars', setAvatarProgress);
      }

      if (coverFile) {
        finalCoverUrl = await uploadToStorage(coverFile, 'artist/covers', setCoverProgress);
      }

      const updatedProfile: ArtistProfile = {
        ...formData,
        photoUrl: finalPhotoUrl,
        coverUrl: finalCoverUrl,
      };

      await saveProfile(updatedProfile);
      setSavedSuccess(true);
      setAvatarFile(null);
      setCoverFile(null);
      setTimeout(() => setSavedSuccess(false), 4000);
    } catch (err: any) {
      console.error('Error updating artist profile:', err);
      setSaveError(err.message || 'Failed to save artist profile to database.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
        <div>
          <h3 className="text-xl font-black text-white uppercase tracking-tight flex items-center gap-2">
            <User className="text-cyan-400" size={20} />
            ZPHRIS Artist Profile Settings (Source of Truth)
          </h3>
          <p className="text-xs text-slate-400 font-mono mt-1">
            Updates configured here persist to Firestore database and synchronize live across /music/artist and portal interfaces.
          </p>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-6 py-2.5 bg-cyan-400 hover:bg-cyan-300 text-black font-black uppercase text-xs rounded-xl transition-colors flex items-center gap-2 cursor-pointer shadow-lg shadow-cyan-400/20 shrink-0"
        >
          {saving ? <RefreshCcw size={14} className="animate-spin" /> : savedSuccess ? <Check size={14} /> : <Save size={14} />}
          {saving ? 'Saving...' : savedSuccess ? 'Saved & Live!' : 'Save Artist Profile'}
        </button>
      </div>

      {savedSuccess && (
        <div className="p-4 bg-emerald-500/15 border border-emerald-500/30 rounded-xl text-emerald-400 text-xs font-mono flex items-center gap-2">
          <Check size={16} /> Artist profile updated successfully and synchronized to database.
        </div>
      )}

      {saveError && (
        <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-xs font-mono">
          {saveError}
        </div>
      )}

      {/* Profile Artwork & Visual References */}
      <div className="bg-slate-900/60 border border-white/10 rounded-2xl p-6 space-y-4">
        <h4 className="text-xs font-mono uppercase tracking-widest text-cyan-400 font-bold flex items-center gap-2">
          <ImageIcon size={14} /> Avatar &amp; Cover Banner Artwork
        </h4>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Avatar Settings */}
          <div className="space-y-3 bg-black/40 border border-white/5 rounded-xl p-4">
            <label className="block text-[10px] font-mono uppercase text-slate-300 font-bold">
              Artist Avatar Image (Square Aspect Ratio)
            </label>
            <div className="flex items-center gap-4">
              <div className="w-20 h-20 rounded-full border-2 border-cyan-400 overflow-hidden shrink-0 bg-slate-950 flex items-center justify-center">
                {avatarFile || formData.photoUrl ? (
                  <img
                    src={avatarFile ? URL.createObjectURL(avatarFile) : formData.photoUrl}
                    alt="Avatar Preview"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User size={32} className="text-slate-600" />
                )}
              </div>
              <div className="flex-1 space-y-2">
                <input
                  type="file"
                  accept="image/*"
                  onChange={e => e.target.files?.[0] && setAvatarFile(e.target.files[0])}
                  className="block w-full text-[11px] text-slate-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-[10px] file:font-mono file:bg-cyan-500/20 file:text-cyan-300 hover:file:bg-cyan-500/30 cursor-pointer"
                />
                <input
                  type="text"
                  value={formData.photoUrl || ''}
                  onChange={e => setFormData({ ...formData, photoUrl: e.target.value })}
                  placeholder="Or paste image URL (https://...)"
                  className="w-full bg-slate-950 border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white focus:border-cyan-400 outline-none"
                />
              </div>
            </div>
            {avatarProgress > 0 && avatarProgress < 100 && (
              <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                <div className="bg-cyan-400 h-full transition-all" style={{ width: `${avatarProgress}%` }} />
              </div>
            )}
          </div>

          {/* Cover Banner Settings */}
          <div className="space-y-3 bg-black/40 border border-white/5 rounded-xl p-4">
            <label className="block text-[10px] font-mono uppercase text-slate-300 font-bold">
              Header Cover Banner Image
            </label>
            <div className="space-y-3">
              <div className="h-20 w-full rounded-xl border border-purple-500/40 overflow-hidden bg-slate-950">
                {coverFile || formData.coverUrl ? (
                  <img
                    src={coverFile ? URL.createObjectURL(coverFile) : formData.coverUrl}
                    alt="Cover Preview"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="flex items-center justify-center h-full text-slate-600">
                    <ImageIcon size={32} />
                  </div>
                )}
              </div>
              <div className="space-y-2">
                <input
                  type="file"
                  accept="image/*"
                  onChange={e => e.target.files?.[0] && setCoverFile(e.target.files[0])}
                  className="block w-full text-[11px] text-slate-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-[10px] file:font-mono file:bg-purple-500/20 file:text-purple-300 hover:file:bg-purple-500/30 cursor-pointer"
                />
                <input
                  type="text"
                  value={formData.coverUrl || ''}
                  onChange={e => setFormData({ ...formData, coverUrl: e.target.value })}
                  placeholder="Or paste cover URL (https://...)"
                  className="w-full bg-slate-950 border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white focus:border-cyan-400 outline-none"
                />
              </div>
            </div>
            {coverProgress > 0 && coverProgress < 100 && (
              <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                <div className="bg-purple-400 h-full transition-all" style={{ width: `${coverProgress}%` }} />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Identifiers */}
      <div className="bg-slate-900/60 border border-white/10 rounded-2xl p-6 space-y-4">
        <h4 className="text-xs font-mono uppercase tracking-widest text-purple-400 font-bold">
          Core Identity Settings
        </h4>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 font-bold">
              Artist Full Name *
            </label>
            <input
              type="text"
              required
              value={formData.artistName}
              onChange={e => setFormData({ ...formData, artistName: e.target.value })}
              className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-2 text-xs text-white focus:border-cyan-400 outline-none"
              placeholder="Zephyris"
            />
          </div>

          <div>
            <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 font-bold">
              Artist Brand / Abbreviation *
            </label>
            <input
              type="text"
              required
              value={formData.artistBrand}
              onChange={e => setFormData({ ...formData, artistBrand: e.target.value })}
              className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-2 text-xs text-white focus:border-cyan-400 outline-none"
              placeholder="ZPHRIS"
            />
          </div>

          <div>
            <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 font-bold">
              Record Label *
            </label>
            <input
              type="text"
              required
              value={formData.label}
              onChange={e => setFormData({ ...formData, label: e.target.value })}
              className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-2 text-xs text-white focus:border-cyan-400 outline-none"
              placeholder="GR Studios AI"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          <div>
            <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 font-bold">
              Artist Classification / Type
            </label>
            <input
              type="text"
              value={formData.artistType}
              onChange={e => setFormData({ ...formData, artistType: e.target.value })}
              className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-2 text-xs text-white focus:border-cyan-400 outline-none"
              placeholder="Independent Recording Artist / Digital Creator"
            />
          </div>

          <div>
            <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 font-bold">
              Status Tag
            </label>
            <input
              type="text"
              value={formData.status}
              onChange={e => setFormData({ ...formData, status: e.target.value })}
              className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-2 text-xs text-white focus:border-cyan-400 outline-none"
              placeholder="Active • Recording & Creative Production"
            />
          </div>
        </div>
      </div>

      {/* Descriptions & Biography */}
      <div className="bg-slate-900/60 border border-white/10 rounded-2xl p-6 space-y-4">
        <h4 className="text-xs font-mono uppercase tracking-widest text-cyan-400 font-bold">
          Biography &amp; Descriptions (Database Synced)
        </h4>

        <div>
          <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 font-bold">
            Short Description (Hero &amp; Profile Summaries)
          </label>
          <textarea
            rows={2}
            value={formData.shortDescription}
            onChange={e => setFormData({ ...formData, shortDescription: e.target.value })}
            className="w-full bg-black/50 border border-white/10 rounded-xl p-3 text-xs text-white focus:border-cyan-400 outline-none resize-none"
          />
        </div>

        <div>
          <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 font-bold">
            Full Biography (About Section)
          </label>
          <textarea
            rows={5}
            value={formData.biography}
            onChange={e => setFormData({ ...formData, biography: e.target.value })}
            className="w-full bg-black/50 border border-white/10 rounded-xl p-3 text-xs text-white focus:border-cyan-400 outline-none resize-y"
          />
        </div>

        <div>
          <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 font-bold">
            Extended Creative Description
          </label>
          <textarea
            rows={4}
            value={formData.longDescription}
            onChange={e => setFormData({ ...formData, longDescription: e.target.value })}
            className="w-full bg-black/50 border border-white/10 rounded-xl p-3 text-xs text-white focus:border-cyan-400 outline-none resize-y"
          />
        </div>

        <div>
          <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 font-bold">
            Creative Philosophy
          </label>
          <input
            type="text"
            value={formData.creativePhilosophy}
            onChange={e => setFormData({ ...formData, creativePhilosophy: e.target.value })}
            className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-2 text-xs text-white focus:border-cyan-400 outline-none"
          />
        </div>
      </div>

      {/* Official Links */}
      <div className="bg-slate-900/60 border border-white/10 rounded-2xl p-6 space-y-4">
        <h4 className="text-xs font-mono uppercase tracking-widest text-amber-400 font-bold">
          Channels &amp; URLs
        </h4>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 font-bold">
              Official Website URL
            </label>
            <input
              type="text"
              value={formData.website}
              onChange={e => setFormData({ ...formData, website: e.target.value })}
              className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-2 text-xs text-white focus:border-cyan-400 outline-none"
            />
          </div>

          <div>
            <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 font-bold">
              Official Support / Licensing Email
            </label>
            <input
              type="email"
              value={formData.email}
              onChange={e => setFormData({ ...formData, email: e.target.value })}
              className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-2 text-xs text-white focus:border-cyan-400 outline-none"
            />
          </div>

          <div>
            <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 font-bold">
              Official Discord Invite URL
            </label>
            <input
              type="text"
              value={formData.discordUrl}
              onChange={e => setFormData({ ...formData, discordUrl: e.target.value })}
              className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-2 text-xs text-white focus:border-cyan-400 outline-none"
            />
          </div>

          <div>
            <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 font-bold">
              SoundCloud Catalog URL
            </label>
            <input
              type="text"
              value={formData.soundCloudUrl}
              onChange={e => setFormData({ ...formData, soundCloudUrl: e.target.value })}
              className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-2 text-xs text-white focus:border-cyan-400 outline-none"
            />
          </div>
        </div>
      </div>

      <div className="flex justify-end gap-3 pt-2">
        <button
          type="submit"
          disabled={saving}
          className="px-8 py-3 bg-white hover:bg-cyan-400 text-black font-black uppercase text-xs rounded-xl transition-colors flex items-center gap-2 cursor-pointer shadow-lg"
        >
          {saving ? <RefreshCcw size={14} className="animate-spin" /> : <Save size={14} />}
          Save All Artist Profile Changes
        </button>
      </div>
    </form>
  );
};
