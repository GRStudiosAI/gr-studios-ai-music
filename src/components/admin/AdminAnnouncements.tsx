import React, { useState } from 'react';
import { Bell, Plus, Trash2, Edit3, Pin, Save, X, Calendar } from 'lucide-react';
import { useArtist } from '../../contexts/ArtistContext';
import { ArtistAnnouncement } from '../../types/artist';

export const AdminAnnouncements: React.FC = () => {
  const { announcements, saveAnnouncement, deleteAnnouncement } = useArtist();
  const [editingAnn, setEditingAnn] = useState<ArtistAnnouncement | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const categories: ArtistAnnouncement['category'][] = ['Release', 'Notice', 'Licensing', 'Studio Update'];

  const startNew = () => {
    const newAnn: ArtistAnnouncement = {
      id: `ann-${Date.now()}`,
      title: '',
      date: new Date().toISOString().split('T')[0],
      category: 'Notice',
      content: '',
      pinned: false,
      published: true,
    };
    setEditingAnn(newAnn);
    setIsNew(true);
    setFormError(null);
  };

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAnn) return;

    setSaving(true);
    setFormError(null);
    try {
      await saveAnnouncement(editingAnn);
      setEditingAnn(null);
      setIsNew(false);
    } catch (err: any) {
      setFormError('Error saving announcement: ' + (err.message || 'Unknown error'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
        <div>
          <h3 className="text-xl font-black text-white uppercase tracking-tight flex items-center gap-2">
            <Bell className="text-yellow-400" size={20} />
            Artist Announcements & Bulletins
          </h3>
          <p className="text-xs text-slate-400 font-mono mt-1">
            Dispatch release alerts, studio notices, and licensing updates to the landing page.
          </p>
        </div>

        <button
          onClick={startNew}
          className="px-4 py-2.5 bg-yellow-500 hover:bg-yellow-400 text-black font-black uppercase text-xs rounded-xl transition-colors flex items-center gap-2 cursor-pointer shrink-0 shadow-lg shadow-yellow-500/20"
        >
          <Plus size={16} /> Create Announcement
        </button>
      </div>

      <div className="space-y-3">
        {announcements.map((item, idx) => (
          <div
            key={`ann-card-${item.id || 'ann'}-${idx}`}
            className={`p-4 bg-slate-900/50 border rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 backdrop-blur-xl transition-all ${
              item.pinned
                ? 'border-yellow-500/40 shadow-lg shadow-yellow-500/5'
                : 'border-white/10 hover:border-white/20'
            }`}
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 mb-1">
                {item.pinned && (
                  <span className="px-2 py-0.5 bg-yellow-500/20 text-yellow-300 text-[9px] font-mono uppercase rounded flex items-center gap-1">
                    <Pin size={10} /> Pinned
                  </span>
                )}
                <span className="px-2 py-0.5 bg-white/5 text-cyan-400 text-[9px] font-mono uppercase rounded">
                  {item.category}
                </span>
                <span className="text-[10px] font-mono text-slate-500">
                  {item.date}
                </span>
                {!item.published && (
                  <span className="px-1.5 py-0.5 bg-red-500/20 text-red-400 text-[9px] font-mono rounded">
                    Draft
                  </span>
                )}
              </div>

              <h4 className="text-base font-bold text-white tracking-tight truncate">
                {item.title}
              </h4>
              <p className="text-xs text-slate-400 line-clamp-2 mt-1">
                {item.content}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
              <button
                onClick={() => {
                  setEditingAnn(item);
                  setIsNew(false);
                }}
                className="p-2 bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white rounded-lg transition-colors cursor-pointer"
                title="Edit announcement"
              >
                <Edit3 size={15} />
              </button>

              <button
                onClick={() => {
                  if (confirm(`Delete announcement "${item.title}"?`)) {
                    deleteAnnouncement(item.id);
                  }
                }}
                className="p-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-lg transition-colors cursor-pointer"
                title="Delete announcement"
              >
                <Trash2 size={15} />
              </button>
            </div>
          </div>
        ))}
      </div>

      {editingAnn && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-xl">
          <div className="max-w-lg w-full bg-slate-900 border border-white/20 rounded-2xl overflow-hidden shadow-2xl flex flex-col">
            <div className="p-4 bg-slate-950 border-b border-white/10 flex items-center justify-between">
              <h4 className="text-base font-bold text-white uppercase tracking-tight">
                {isNew ? 'New Announcement' : 'Edit Announcement'}
              </h4>
              <button
                onClick={() => setEditingAnn(null)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="p-6 space-y-4 text-xs">
              {formError && (
                <div className="p-3 bg-red-500/15 border border-red-500/30 rounded-xl text-red-300 font-mono text-xs">
                  {formError}
                </div>
              )}
              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 font-bold">
                  Announcement Title *
                </label>
                <input
                  type="text"
                  required
                  value={editingAnn.title}
                  onChange={e => setEditingAnn({ ...editingAnn, title: e.target.value })}
                  className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-white outline-none focus:border-cyan-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 font-bold">
                    Category
                  </label>
                  <select
                    value={editingAnn.category}
                    onChange={e => setEditingAnn({ ...editingAnn, category: e.target.value as any })}
                    className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-white outline-none focus:border-cyan-400"
                  >
                    {categories.map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 font-bold">
                    Date
                  </label>
                  <input
                    type="date"
                    value={editingAnn.date}
                    onChange={e => setEditingAnn({ ...editingAnn, date: e.target.value })}
                    className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-white outline-none focus:border-cyan-400"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 font-bold">
                  Announcement Message / Text *
                </label>
                <textarea
                  rows={4}
                  required
                  value={editingAnn.content}
                  onChange={e => setEditingAnn({ ...editingAnn, content: e.target.value })}
                  className="w-full bg-black/50 border border-white/10 rounded-xl p-3 text-white outline-none focus:border-cyan-400 resize-none"
                />
              </div>

              <div className="flex items-center gap-6 pt-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingAnn.pinned}
                    onChange={e => setEditingAnn({ ...editingAnn, pinned: e.target.checked })}
                    className="rounded bg-black border-white/20"
                  />
                  <span className="text-slate-300">Pin to Top</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingAnn.published}
                    onChange={e => setEditingAnn({ ...editingAnn, published: e.target.checked })}
                    className="rounded bg-black border-white/20"
                  />
                  <span className="text-slate-300">Published</span>
                </label>
              </div>

              <div className="pt-4 border-t border-white/10 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingAnn(null)}
                  className="px-4 py-2 bg-slate-800 text-slate-300 rounded-lg hover:bg-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2 bg-yellow-500 hover:bg-yellow-400 text-black font-bold rounded-lg"
                >
                  {saving ? 'Saving...' : 'Save Announcement'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
