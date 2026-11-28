import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Disc, X, Upload, Camera } from 'lucide-react';

interface VinylReleaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaveVinyl: (release: {
    title: string;
    artworkUrl: string;
    pressingQuantity: number;
    price: number;
    status: string;
    preorderUrl: string;
    description: string;
  }) => Promise<void>;
}

export const VinylReleaseModal: React.FC<VinylReleaseModalProps> = ({
  isOpen,
  onClose,
  onSaveVinyl,
}) => {
  const [title, setTitle] = useState('');
  const [artworkUrl, setArtworkUrl] = useState('');
  const [pressingQuantity, setPressingQuantity] = useState('500');
  const [price, setPrice] = useState('29.99');
  const [status, setStatus] = useState('preorder');
  const [preorderUrl, setPreorderUrl] = useState('');
  const [description, setDescription] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  if (!isOpen) return null;

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      setArtworkUrl(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      alert('Vinyl Title is required.');
      return;
    }
    setIsSaving(true);
    try {
      await onSaveVinyl({
        title: title.trim(),
        artworkUrl: artworkUrl || '',
        pressingQuantity: Number(pressingQuantity) || 500,
        price: Number(price) || 29.99,
        status,
        preorderUrl: preorderUrl.trim(),
        description: description.trim(),
      });
      onClose();
    } catch (err) {
      console.error('Failed to save vinyl release:', err);
      alert('Failed to save vinyl release.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className="bg-slate-900 border border-amber-500/30 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl font-sans"
        >
          <div className="p-5 bg-gradient-to-r from-amber-950/60 via-slate-900 to-slate-950 border-b border-amber-500/20 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Disc className="text-amber-400" size={20} />
              <h3 className="text-sm font-mono uppercase font-bold text-white tracking-wider">
                Create Vinyl Pressing / Release
              </h3>
            </div>
            <button onClick={onClose} className="p-1 hover:bg-white/10 text-slate-400 hover:text-white rounded-lg">
              <X size={18} />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-5 space-y-4 font-mono text-xs">
            <div>
              <label className="text-slate-300 font-bold block mb-1">Vinyl Title *</label>
              <input
                type="text"
                required
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="e.g. ShadowPulse Deluxe 180g Vinyl Edition"
                className="w-full bg-slate-950 border border-white/15 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-400"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-slate-300 font-bold block mb-1">Pressing Qty</label>
                <input
                  type="number"
                  value={pressingQuantity}
                  onChange={e => setPressingQuantity(e.target.value)}
                  placeholder="500"
                  className="w-full bg-slate-950 border border-white/15 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">Price ($ USD)</label>
                <input
                  type="number"
                  step="0.01"
                  value={price}
                  onChange={e => setPrice(e.target.value)}
                  placeholder="29.99"
                  className="w-full bg-slate-950 border border-white/15 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-slate-300 font-bold block mb-1">Status</label>
                <select
                  value={status}
                  onChange={e => setStatus(e.target.value)}
                  className="w-full bg-slate-950 border border-white/15 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-400"
                >
                  <option value="preorder">Pre-Order</option>
                  <option value="available">In Stock / Available</option>
                  <option value="limited">Limited Edition</option>
                  <option value="sold_out">Sold Out</option>
                </select>
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">Pre-Order / Store URL</label>
                <input
                  type="url"
                  value={preorderUrl}
                  onChange={e => setPreorderUrl(e.target.value)}
                  placeholder="https://grstudios.shop/vinyl"
                  className="w-full bg-slate-950 border border-white/15 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>

            <div>
              <label className="text-slate-300 font-bold block mb-1">Vinyl Artwork</label>
              <label className="p-3 bg-slate-950 border border-dashed border-white/20 hover:border-amber-400 rounded-xl flex items-center justify-center gap-2 cursor-pointer">
                <Camera size={16} className="text-amber-400" />
                <span className="text-slate-400">Select Image File</span>
                <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
              </label>
              {artworkUrl ? (
                <img src={artworkUrl} alt="" className="mt-2 w-16 h-16 rounded-lg object-cover border border-amber-500/30" />
              ) : (
                <div className="mt-2 w-16 h-16 rounded-lg bg-slate-950 border border-white/10 flex items-center justify-center">
                  <Disc size={20} className="text-slate-700" />
                </div>
              )}
            </div>

            <div>
              <label className="text-slate-300 font-bold block mb-1">Description & Mastering Notes</label>
              <textarea
                rows={2}
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="180g heavy audiophile press, mastered at 45 RPM..."
                className="w-full bg-slate-950 border border-white/15 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-400 resize-none"
              />
            </div>

            <div className="pt-2 flex items-center justify-end gap-3 border-t border-white/10">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 bg-white/5 hover:bg-white/10 text-slate-300 rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl shadow-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                {isSaving ? 'Saving...' : 'Create Vinyl Release'}
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
