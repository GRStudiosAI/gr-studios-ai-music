import React, { useState } from 'react';
import { 
  ImageIcon, 
  Plus, 
  Trash2, 
  Star, 
  Eye, 
  EyeOff, 
  Upload, 
  Save, 
  ArrowUp, 
  ArrowDown, 
  Edit3, 
  Check, 
  X,
  ExternalLink
} from 'lucide-react';
import { useArtist } from '../../contexts/ArtistContext';
import { ArtistImage } from '../../types/artist';
import { supabase } from '../../lib/supabase';

export const AdminImageLibrary: React.FC = () => {
  const { images, saveImage, deleteImage, setFeaturedImage, reorderImages } = useArtist();
  
  const [editingImage, setEditingImage] = useState<ArtistImage | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const categories: ArtistImage['category'][] = ['portraits', 'promotional', 'artwork', 'albums', 'gallery'];

  const startNewImage = () => {
    const newImg: ArtistImage = {
      id: `img-${Date.now()}`,
      url: '',
      title: '',
      caption: '',
      description: '',
      altText: '',
      category: 'portraits',
      featured: false,
      displayOrder: images.length + 1,
      published: true,
      uploadDate: new Date().toISOString().split('T')[0],
      credit: 'GR Studios AI',
    };
    setEditingImage(newImg);
    setIsNew(true);
    setSelectedFile(null);
  };

  const handleFileUpload = async (file: File): Promise<string> => {
    const fileExt = file.name.split('.').pop();
    const fileName = `artist-gallery/${Date.now()}_${Math.random().toString(36).substring(2, 7)}.${fileExt}`;
    
    const { error } = await supabase.storage
      .from('gr-studios-media')
      .upload(fileName, file, { cacheControl: '3600', upsert: false });

    if (error) throw error;

    const { data: { publicUrl } } = supabase.storage
      .from('gr-studios-media')
      .getPublicUrl(fileName);

    return publicUrl;
  };

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingImage) return;

    setUploading(true);
    setFormError(null);
    try {
      let finalUrl = editingImage.url;
      if (selectedFile) {
        finalUrl = await handleFileUpload(selectedFile);
      }

      if (!finalUrl) {
        setFormError('Please specify an image URL or upload an image file.');
        setUploading(false);
        return;
      }

      const updated = { ...editingImage, url: finalUrl };
      await saveImage(updated);
      setEditingImage(null);
      setIsNew(false);
      setSelectedFile(null);
    } catch (err: any) {
      console.error(err);
      setFormError('Failed to save image: ' + (err.message || 'Unknown error'));
    } finally {
      setUploading(false);
    }
  };

  const handleMove = async (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= images.length) return;

    const newOrder = [...images];
    const temp = newOrder[index];
    newOrder[index] = newOrder[targetIndex];
    newOrder[targetIndex] = temp;

    await reorderImages(newOrder);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
        <div>
          <h3 className="text-xl font-black text-white uppercase tracking-tight flex items-center gap-2">
            <ImageIcon className="text-purple-400" size={20} />
            ZPHRIS Artist Image Library
          </h3>
          <p className="text-xs text-slate-400 font-mono mt-1">
            Manage portraits, promotional artwork, album covers, and designate the Primary Featured Artist Image.
          </p>
        </div>

        <button
          onClick={startNewImage}
          className="px-4 py-2.5 bg-purple-600 hover:bg-purple-500 text-white font-black uppercase text-xs rounded-xl transition-colors flex items-center gap-2 cursor-pointer shrink-0 shadow-lg shadow-purple-600/20"
        >
          <Plus size={16} /> Add New Media
        </button>
      </div>

      {/* Image Grid / Manager List */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {images.map((img, idx) => (
          <div
            key={`img-${img.id || 'i'}-${idx}`}
            className={`bg-slate-900/60 border rounded-2xl overflow-hidden backdrop-blur-xl flex flex-col justify-between transition-all ${
              img.featured
                ? 'border-purple-500 shadow-lg shadow-purple-500/10'
                : 'border-white/10 hover:border-white/20'
            }`}
          >
            {/* Image Preview Area */}
            <div className="relative aspect-[4/3] bg-black/60 overflow-hidden">
              <img src={img.url} alt={img.altText || img.title} className="w-full h-full object-cover" />
              
              {/* Badges Overlay */}
              <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5">
                <span className="px-2 py-0.5 bg-black/80 backdrop-blur-md text-[9px] font-mono uppercase text-cyan-300 rounded border border-white/10">
                  {img.category}
                </span>
                {img.featured && (
                  <span className="px-2 py-0.5 bg-purple-600 text-white text-[9px] font-mono uppercase rounded flex items-center gap-1 shadow">
                    <Star size={10} fill="currentColor" /> Featured
                  </span>
                )}
                {!img.published && (
                  <span className="px-2 py-0.5 bg-red-600/90 text-white text-[9px] font-mono uppercase rounded">
                    Draft / Hidden
                  </span>
                )}
              </div>

              {/* Order Controls */}
              <div className="absolute top-2.5 right-2.5 flex gap-1 bg-black/80 p-1 rounded-lg border border-white/10">
                <button
                  disabled={idx === 0}
                  onClick={() => handleMove(idx, 'up')}
                  className="p-1 hover:text-cyan-400 disabled:opacity-30 disabled:hover:text-inherit"
                  title="Move up"
                >
                  <ArrowUp size={12} />
                </button>
                <button
                  disabled={idx === images.length - 1}
                  onClick={() => handleMove(idx, 'down')}
                  className="p-1 hover:text-cyan-400 disabled:opacity-30 disabled:hover:text-inherit"
                  title="Move down"
                >
                  <ArrowDown size={12} />
                </button>
              </div>
            </div>

            {/* Info and Actions */}
            <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
              <div>
                <h4 className="text-sm font-bold text-white truncate">{img.title}</h4>
                <p className="text-xs text-slate-400 line-clamp-2 mt-1">{img.caption}</p>
                <p className="text-[10px] font-mono text-slate-500 mt-2">Credit: {img.credit}</p>
              </div>

              {/* Action Buttons */}
              <div className="border-t border-white/10 pt-3 flex items-center justify-between gap-2">
                <button
                  onClick={() => setFeaturedImage(img.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-[10px] font-mono uppercase transition-colors flex items-center gap-1 cursor-pointer ${
                    img.featured
                      ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40'
                      : 'bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white'
                  }`}
                  title="Designate as primary featured artist image"
                >
                  <Star size={11} fill={img.featured ? 'currentColor' : 'none'} />
                  {img.featured ? 'Featured' : 'Set Featured'}
                </button>

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => {
                      setEditingImage(img);
                      setIsNew(false);
                    }}
                    className="p-1.5 bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white rounded-lg transition-colors cursor-pointer"
                    title="Edit image properties"
                  >
                    <Edit3 size={13} />
                  </button>
                  <button
                    onClick={() => {
                      if (confirm(`Delete image "${img.title}"?`)) {
                        deleteImage(img.id);
                      }
                    }}
                    className="p-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-lg transition-colors cursor-pointer"
                    title="Delete image"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Edit / Add Modal */}
      {editingImage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-xl">
          <div className="max-w-xl w-full bg-slate-900 border border-white/20 rounded-2xl overflow-hidden shadow-2xl max-h-[90vh] flex flex-col">
            <div className="p-4 bg-slate-950 border-b border-white/10 flex items-center justify-between">
              <h4 className="text-base font-bold text-white uppercase tracking-tight">
                {isNew ? 'Add New Artist Media' : 'Edit Media Properties'}
              </h4>
              <button
                onClick={() => setEditingImage(null)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="p-6 overflow-y-auto space-y-4 text-xs">
              {formError && (
                <div className="p-3 bg-red-500/15 border border-red-500/30 rounded-xl text-red-300 font-mono text-xs">
                  {formError}
                </div>
              )}
              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 font-bold">
                  Image Title *
                </label>
                <input
                  type="text"
                  required
                  value={editingImage.title}
                  onChange={e => setEditingImage({ ...editingImage, title: e.target.value })}
                  className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-white outline-none focus:border-cyan-400"
                  placeholder="e.g. ZPHRIS Neon Portrait"
                />
              </div>

              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 font-bold">
                  Category
                </label>
                <select
                  value={editingImage.category}
                  onChange={e => setEditingImage({ ...editingImage, category: e.target.value as any })}
                  className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-white outline-none focus:border-cyan-400"
                >
                  {categories.map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              {/* Direct URL OR Upload File */}
              <div className="space-y-2 p-3 bg-black/40 border border-white/5 rounded-xl">
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 font-bold">
                    Direct Image URL (or upload below)
                  </label>
                  <input
                    type="text"
                    value={editingImage.url}
                    onChange={e => setEditingImage({ ...editingImage, url: e.target.value })}
                    className="w-full bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-white outline-none focus:border-cyan-400 font-mono text-[11px]"
                    placeholder="https://... or /assets/..."
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 font-bold">
                    Upload Local File (Supabase Storage)
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={e => setSelectedFile(e.target.files?.[0] || null)}
                    className="text-[10px] text-slate-400 file:mr-3 file:py-1 file:px-3 file:rounded file:border-0 file:text-[10px] file:bg-white/10 file:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 font-bold">
                  Caption
                </label>
                <input
                  type="text"
                  value={editingImage.caption}
                  onChange={e => setEditingImage({ ...editingImage, caption: e.target.value })}
                  className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-white outline-none focus:border-cyan-400"
                  placeholder="Short display caption"
                />
              </div>

              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 font-bold">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={editingImage.description}
                  onChange={e => setEditingImage({ ...editingImage, description: e.target.value })}
                  className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-white outline-none focus:border-cyan-400 resize-none"
                  placeholder="Detailed context"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 font-bold">
                    Alt Text
                  </label>
                  <input
                    type="text"
                    value={editingImage.altText}
                    onChange={e => setEditingImage({ ...editingImage, altText: e.target.value })}
                    className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-white outline-none focus:border-cyan-400"
                    placeholder="Accessibility description"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 font-bold">
                    Credits
                  </label>
                  <input
                    type="text"
                    value={editingImage.credit}
                    onChange={e => setEditingImage({ ...editingImage, credit: e.target.value })}
                    className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-white outline-none focus:border-cyan-400"
                    placeholder="GR Studios AI"
                  />
                </div>
              </div>

              <div className="flex items-center gap-6 pt-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingImage.published}
                    onChange={e => setEditingImage({ ...editingImage, published: e.target.checked })}
                    className="rounded bg-black border-white/20"
                  />
                  <span className="text-slate-300">Published to Live Gallery</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingImage.featured}
                    onChange={e => setEditingImage({ ...editingImage, featured: e.target.checked })}
                    className="rounded bg-black border-white/20"
                  />
                  <span className="text-slate-300">Featured Image</span>
                </label>
              </div>

              <div className="pt-4 border-t border-white/10 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingImage(null)}
                  className="px-4 py-2 bg-slate-800 text-slate-300 rounded-lg hover:bg-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploading}
                  className="px-6 py-2 bg-purple-600 hover:bg-purple-500 text-white font-bold rounded-lg flex items-center gap-2"
                >
                  {uploading ? 'Processing...' : 'Save Media'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
