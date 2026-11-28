import React, { useState, useEffect } from 'react';
import { db } from '../lib/firebase';
import { supabase } from '../lib/supabase';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { handleFirestoreError, OperationType } from '../lib/firestore-errors';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { Upload, Shield } from 'lucide-react';

export default function ArtistAdmin() {
  const { user, isAdmin, login } = useAuth();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: 'Zephyris',
    bio: '',
    about: '',
    contactInfo: '',
    profileImageUrl: ''
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);

  useEffect(() => {
    if (isAdmin) {
      fetchArtist();
    } else {
      setLoading(false);
    }
  }, [isAdmin]);

  const fetchArtist = async () => {
    const docRef = doc(db, 'artists', 'zephyris');
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      setFormData(docSnap.data() as any);
    }
    setLoading(false);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setImageFile(e.target.files[0]);
    }
  };

  const uploadImage = async (): Promise<string | null> => {
    if (!imageFile) return formData.profileImageUrl;
    const fileExt = imageFile.name.split('.').pop();
    const fileName = `artists/zephyris_${Date.now()}.${fileExt}`;
    
    setUploadProgress(10);
    const { data, error } = await supabase.storage
      .from('gr-studios-media')
      .upload(fileName, imageFile);

    if (error) throw error;

    const { data: { publicUrl } } = supabase.storage
      .from('gr-studios-media')
      .getPublicUrl(fileName);

    setUploadProgress(100);
    return publicUrl;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const imageUrl = await uploadImage();
      await setDoc(doc(db, 'artists', 'zephyris'), {
        ...formData,
        profileImageUrl: imageUrl,
        updatedAt: serverTimestamp()
      }, { merge: true });
      navigate('/music/artist');
    } catch (e: any) {
      console.error(e);
      handleFirestoreError(e, OperationType.WRITE, 'artists/zephyris');
      setError(e?.message || "Error saving artist profile");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="py-20 text-center text-white">Loading...</div>;

  if (!isAdmin) {
    return (
      <div className="py-20 text-center max-w-md mx-auto px-4 text-white">
        <Shield className="w-16 h-16 mx-auto text-purple-400 mb-4 animate-pulse" />
        <h2 className="text-2xl font-bold mb-2 uppercase tracking-widest">Artist Page Edit</h2>
        <p className="text-slate-400 mb-6 text-sm">Administrator clearance required to edit the artist profile.</p>
        {!user ? (
          <button
            onClick={() => login()}
            className="px-6 py-2.5 bg-purple-600 hover:bg-purple-500 text-white rounded-xl font-bold uppercase tracking-wider text-xs transition-colors"
          >
            Admin Sign In
          </button>
        ) : (
          <p className="text-red-400 font-mono text-xs">Access Denied: Level 5 Administrator clearance required.</p>
        )}
      </div>
    );
  }

  return (
    <div className="py-10 px-4 max-w-2xl mx-auto text-white">
      <h1 className="text-2xl font-black mb-6">Edit Artist Profile</h1>
      {error && (
        <div className="p-3 bg-red-500/15 border border-red-500/30 rounded-xl text-red-400 font-mono text-xs mb-4">
          {error}
        </div>
      )}
      <form onSubmit={handleSubmit} className="space-y-4">
        <input name="name" value={formData.name} onChange={handleChange} placeholder="Name" className="w-full bg-slate-900 p-2 rounded" />
        <textarea name="bio" value={formData.bio} onChange={handleChange} placeholder="Bio" className="w-full bg-slate-900 p-2 rounded" rows={3} />
        <textarea name="about" value={formData.about} onChange={handleChange} placeholder="About" className="w-full bg-slate-900 p-2 rounded" rows={5} />
        
        <div className="bg-slate-900 p-4 rounded">
          <label className="block mb-2 text-sm text-slate-400">Profile Image</label>
          <input type="file" accept="image/*" onChange={handleImageChange} className="w-full mb-2" />
          {formData.profileImageUrl && !imageFile && (
            <img src={formData.profileImageUrl} alt="Current" className="w-20 h-20 object-cover rounded mt-2" />
          )}
          {uploadProgress > 0 && uploadProgress < 100 && <p className="text-sm text-purple-400">Uploading: {uploadProgress}%</p>}
        </div>

        <button type="submit" className="bg-purple-600 px-4 py-2 rounded font-bold" disabled={saving}>
          {saving ? 'Saving...' : 'Save Profile'}
        </button>
      </form>
    </div>
  );
}
