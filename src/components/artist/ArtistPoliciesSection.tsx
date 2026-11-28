import React, { useState } from 'react';
import { motion } from 'motion/react';
import { 
  Scale, 
  ShieldCheck, 
  Lock, 
  FileCheck, 
  FileText, 
  AlertTriangle, 
  Copy, 
  Check, 
  Download,
  BotOff,
  UserCheck
} from 'lucide-react';
import { useArtist } from '../../contexts/ArtistContext';

export const ArtistPoliciesSection: React.FC = () => {
  const { profile } = useArtist();
  const [activeTab, setActiveTab] = useState<'tos' | 'privacy' | 'copyright' | 'licensing' | 'usageRules'>('tos');
  const [copied, setCopied] = useState(false);

  const policyTabs = [
    { id: 'tos', label: 'Artist TOS', title: 'Artist Terms of Service', icon: Scale },
    { id: 'privacy', label: 'Artist Privacy', title: 'Artist Privacy Policy', icon: Lock },
    { id: 'copyright', label: 'Copyright Policy', title: 'Artist Copyright Policy', icon: ShieldCheck },
    { id: 'licensing', label: 'Licensing & Rights', title: 'Master & Sync Licensing', icon: FileCheck },
    { id: 'usageRules', label: 'Usage & AI Rules', title: 'Usage Rules & AI Restrictions', icon: BotOff },
  ] as const;

  const activePolicyContent = profile.policies?.[activeTab] || 'Policy statement pending configuration.';

  const handleCopy = () => {
    navigator.clipboard.writeText(activePolicyContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <section id="artist-legal" className="py-8 sm:py-12 lg:py-16 bg-slate-950 relative border-b border-white/5">
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8">
        
        {/* Section Heading */}
        <div className="max-w-3xl mb-6 sm:mb-8">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 sm:px-3 sm:py-1 bg-cyan-500/10 border border-cyan-500/30 rounded-full text-cyan-300 text-[10px] sm:text-xs font-mono uppercase tracking-widest mb-2 sm:mb-3">
            <Scale size={13} />
            Legal Framework & Governance
          </div>
          <h2 className="text-xl sm:text-3xl lg:text-4xl font-black text-white tracking-tight uppercase">
            Artist Legal Policies & Rights
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 sm:mt-2">
            Binding legal terms governing the music, intellectual property, and streaming assets of ZPHRIS (Zephyris) and GR Studios AI.
          </p>
        </div>

        {/* Tab Selector */}
        <div className="flex flex-wrap gap-2 mb-8 border-b border-white/10 pb-4">
          {policyTabs.map((tab) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2.5 rounded-xl text-xs font-mono uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-cyan-500 text-black font-bold shadow-lg shadow-cyan-500/20'
                    : 'bg-slate-900/60 text-slate-400 hover:text-white hover:bg-slate-800 border border-white/5'
                }`}
              >
                <tab.icon size={14} />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Policy Content Viewer */}
        <div className="bg-slate-900/50 border border-white/10 rounded-3xl p-6 sm:p-10 backdrop-blur-xl shadow-2xl relative">
          
          {/* Header of Viewer */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-white/10 mb-6">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-cyan-400 block mb-1">
                Official Binding Instrument
              </span>
              <h3 className="text-xl sm:text-2xl font-black text-white uppercase tracking-tight">
                {policyTabs.find(t => t.id === activeTab)?.title}
              </h3>
              <p className="text-xs text-slate-400 font-mono mt-0.5">
                Effective Date: October 2026 • Governing Entity: GR Studios AI
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleCopy}
                className="px-3.5 py-2 bg-white/5 hover:bg-white/15 border border-white/10 text-slate-300 hover:text-white rounded-lg text-xs font-mono transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                {copied ? <Check size={13} className="text-green-400" /> : <Copy size={13} />}
                {copied ? 'Copied to Clipboard' : 'Copy Text'}
              </button>
            </div>
          </div>

          {/* AI Training & Voice Cloning High-Priority Warning (Displayed on Usage Rules & TOS) */}
          {(activeTab === 'usageRules' || activeTab === 'copyright') && (
            <div className="mb-6 p-4 sm:p-5 bg-red-950/30 border border-red-500/30 rounded-2xl flex items-start gap-4 text-xs text-red-200">
              <div className="p-2 bg-red-500/20 rounded-lg shrink-0 text-red-400 mt-0.5">
                <AlertTriangle size={18} />
              </div>
              <div className="space-y-1">
                <h5 className="font-bold text-red-300 uppercase tracking-wider font-mono text-[11px]">
                  CRITICAL PROHIBITION: AI Model Training & Voice Cloning
                </h5>
                <p className="text-slate-300 leading-relaxed text-[11px]">
                  All scraping, ingesting, tokenizing, or training of machine learning models, neural voice clones, text-to-music systems, or speech synthesizer datasets on audio recordings, stems, beatbox samples, or compositions by ZPHRIS (Zephyris) is strictly illegal and subject to international copyright enforcement.
                </p>
              </div>
            </div>
          )}

          {/* Legal Text Formatted */}
          <div className="font-mono text-xs sm:text-sm text-slate-300 whitespace-pre-wrap leading-relaxed bg-black/40 p-6 sm:p-8 rounded-2xl border border-white/5 overflow-x-auto max-h-[550px] overflow-y-auto">
            {activePolicyContent}
          </div>

          {/* Verification Stamp Footer */}
          <div className="mt-6 pt-4 border-t border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-[11px] font-mono text-slate-500">
            <span className="flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-cyan-400" />
              Verified Authenticity: GR Studios AI Legal Operations
            </span>
            <span>All Rights Reserved © 2026 Zephyris / GR Studios AI</span>
          </div>

        </div>

      </div>
    </section>
  );
};
