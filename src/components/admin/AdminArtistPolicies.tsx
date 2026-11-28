import React, { useState, useEffect } from 'react';
import { Scale, Save, RefreshCcw, Check, Lock, ShieldCheck, FileCheck, BotOff } from 'lucide-react';
import { useArtist } from '../../contexts/ArtistContext';
import { ArtistPolicies } from '../../types/artist';

export const AdminArtistPolicies: React.FC = () => {
  const { profile, saveProfile } = useArtist();
  const [policies, setPolicies] = useState<ArtistPolicies>(profile.policies);
  const [activeTab, setActiveTab] = useState<keyof ArtistPolicies>('tos');
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (profile.policies) {
      setPolicies(profile.policies);
    }
  }, [profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedSuccess(false);
    setSaveError(null);
    try {
      await saveProfile({
        ...profile,
        policies,
      });
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err: any) {
      console.error(err);
      setSaveError(err.message || 'Failed to save policies');
    } finally {
      setSaving(false);
    }
  };

  const tabs: { key: keyof ArtistPolicies; label: string; icon: any }[] = [
    { key: 'tos', label: 'Artist TOS', icon: Scale },
    { key: 'privacy', label: 'Privacy Policy', icon: Lock },
    { key: 'copyright', label: 'Copyright Policy', icon: ShieldCheck },
    { key: 'licensing', label: 'Licensing & Rights', icon: FileCheck },
    { key: 'usageRules', label: 'Usage Rules & AI Restrictions', icon: BotOff },
  ];

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
        <div>
          <h3 className="text-xl font-black text-white uppercase tracking-tight flex items-center gap-2">
            <Scale className="text-cyan-400" size={20} />
            Artist Legal Policies & Rights Management
          </h3>
          <p className="text-xs text-slate-400 font-mono mt-1">
            Edit live artist terms, privacy standards, copyright statements, sync licensing conditions, and AI training restrictions.
          </p>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-6 py-2.5 bg-cyan-400 hover:bg-cyan-300 text-black font-black uppercase text-xs rounded-xl transition-colors flex items-center gap-2 cursor-pointer shadow-lg shadow-cyan-400/20 shrink-0"
        >
          {saving ? <RefreshCcw size={14} className="animate-spin" /> : savedSuccess ? <Check size={14} /> : <Save size={14} />}
          {saving ? 'Saving...' : savedSuccess ? 'Policies Saved!' : 'Save All Policies'}
        </button>
      </div>

      {savedSuccess && (
        <div className="p-4 bg-green-500/10 border border-green-500/30 rounded-xl text-green-400 text-xs font-mono flex items-center gap-2">
          <Check size={16} /> Artist legal policies updated and synchronized to live website.
        </div>
      )}

      {saveError && (
        <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-xs font-mono">
          {saveError}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {tabs.map(tab => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`px-4 py-2.5 rounded-xl text-xs font-mono uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer ${
              activeTab === tab.key
                ? 'bg-purple-600 text-white font-bold shadow-lg shadow-purple-600/20'
                : 'bg-slate-900/60 text-slate-400 hover:text-white border border-white/5'
            }`}
          >
            <tab.icon size={14} />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Editor Box */}
      <div className="bg-slate-900/60 border border-white/10 rounded-2xl p-6 space-y-3">
        <div className="flex items-center justify-between">
          <label className="text-xs font-mono uppercase text-slate-300 font-bold block">
            {tabs.find(t => t.key === activeTab)?.label} Text (Markdown / Plain Text)
          </label>
          <span className="text-[10px] font-mono text-slate-500">Live Legal Policy</span>
        </div>

        <textarea
          rows={16}
          value={policies[activeTab] || ''}
          onChange={e => setPolicies({ ...policies, [activeTab]: e.target.value })}
          className="w-full bg-black/60 border border-white/10 rounded-xl p-4 text-xs text-white font-mono leading-relaxed outline-none focus:border-cyan-400 resize-y"
          placeholder="Enter legal text..."
        />

        <p className="text-[10px] text-slate-500 font-mono">
          Changes will immediately take effect on the public legal portal after clicking "Save All Policies".
        </p>
      </div>

      <div className="flex justify-end pt-2">
        <button
          type="submit"
          disabled={saving}
          className="px-8 py-3 bg-white hover:bg-cyan-400 text-black font-black uppercase text-xs rounded-xl transition-colors flex items-center gap-2 cursor-pointer"
        >
          {saving ? <RefreshCcw size={14} className="animate-spin" /> : <Save size={14} />}
          Save All Policies
        </button>
      </div>
    </form>
  );
};
