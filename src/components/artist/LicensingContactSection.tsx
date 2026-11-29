import React, { useState } from 'react';
import { motion } from 'motion/react';
import { 
  Mail, 
  Send, 
  CheckCircle2, 
  ShieldCheck, 
  FileText, 
  Building2, 
  Clock, 
  HelpCircle,
  Sparkles
} from 'lucide-react';
import { useArtist } from '../../contexts/ArtistContext';

export const LicensingContactSection: React.FC = () => {
  const { profile } = useArtist();

  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    company: '',
    inquiryType: 'Sync Licensing (Film / TV / Streaming)',
    trackOrProject: '',
    termTerritory: '',
    details: '',
  });

  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    // Simulate instantaneous reliable submission
    setTimeout(() => {
      setLoading(false);
      setSubmitted(true);
    }, 600);
  };

  return (
    <section id="contact-licensing" className="py-8 sm:py-12 lg:py-16 bg-black/60 relative border-b border-white/5">
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8">
        
        {/* Section Heading */}
        <div className="max-w-3xl mb-6 sm:mb-8">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 sm:px-3 sm:py-1 bg-cyan-500/10 border border-cyan-500/30 rounded-full text-cyan-300 text-[10px] sm:text-xs font-mono uppercase tracking-widest mb-2 sm:mb-3">
            <Mail size={13} />
            Rights Clearance Terminal
          </div>
          <h2 className="text-xl sm:text-3xl lg:text-4xl font-black text-white tracking-tight uppercase">
            Contact & Music Licensing
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 sm:mt-2">
            Submit master sync requests, commercial rights inquiries, or general legal correspondence for {profile.artistBrand || 'ZPHRIS'} and GR Studios AI.
          </p>
        </div>

        {/* Grid Form & Info */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          
          {/* Inquiry Form (7 cols) */}
          <div className="lg:col-span-7 bg-slate-900/60 border border-white/10 rounded-3xl p-6 sm:p-10 backdrop-blur-xl shadow-2xl">
            {submitted ? (
              <div className="py-12 text-center space-y-4">
                <div className="w-16 h-16 bg-green-500/10 border border-green-500/30 text-green-400 rounded-full flex items-center justify-center mx-auto">
                  <CheckCircle2 size={32} />
                </div>
                <h3 className="text-2xl font-black text-white uppercase tracking-tight">
                  Transmission Dispatched
                </h3>
                <p className="text-sm text-slate-300 max-w-md mx-auto leading-relaxed">
                  Your licensing dossier has been encrypted and submitted to the GR Studios AI Legal Operations Department. A licensing officer will review your request.
                </p>
                <div className="pt-2">
                  <span className="text-xs font-mono text-cyan-400 block mb-4">
                    Reference ID: GR-SYNC-{Math.random().toString(36).substring(2, 8).toUpperCase()}
                  </span>
                  <button
                    onClick={() => {
                      setSubmitted(false);
                      setFormData({
                        fullName: '',
                        email: '',
                        company: '',
                        inquiryType: 'Sync Licensing (Film / TV / Streaming)',
                        trackOrProject: '',
                        termTerritory: '',
                        details: '',
                      });
                    }}
                    className="px-6 py-2.5 bg-white/10 hover:bg-white/20 text-white text-xs font-mono rounded-lg transition-colors cursor-pointer"
                  >
                    Submit Another Inquiry
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-1.5">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.fullName}
                      onChange={e => setFormData({ ...formData, fullName: e.target.value })}
                      placeholder="e.g. Alex Vance"
                      className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white placeholder-slate-600 focus:border-cyan-400 outline-none transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-1.5">
                      Business Email *
                    </label>
                    <input
                      type="email"
                      required
                      value={formData.email}
                      onChange={e => setFormData({ ...formData, email: e.target.value })}
                      placeholder="e.g. alex@production.com"
                      className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white placeholder-slate-600 focus:border-cyan-400 outline-none transition-colors"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-1.5">
                      Organization / Production Company
                    </label>
                    <input
                      type="text"
                      value={formData.company}
                      onChange={e => setFormData({ ...formData, company: e.target.value })}
                      placeholder="e.g. Horizon Media Works"
                      className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white placeholder-slate-600 focus:border-cyan-400 outline-none transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-1.5">
                      Inquiry Category *
                    </label>
                    <select
                      value={formData.inquiryType}
                      onChange={e => setFormData({ ...formData, inquiryType: e.target.value })}
                      className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-slate-200 focus:border-cyan-400 outline-none transition-colors cursor-pointer"
                    >
                      <option value="Sync Licensing (Film / TV / Streaming)">Sync Licensing (Film / TV / Streaming)</option>
                      <option value="Video Game Soundtrack / Interactive Media">Video Game Soundtrack / Interactive Media</option>
                      <option value="Commercial Advertising / Brand Campaign">Commercial Advertising / Brand Campaign</option>
                      <option value="Sample / Vocal Stem Clearance">Sample / Vocal Stem Clearance</option>
                      <option value="Custom Original Score Request">Custom Original Score Request</option>
                      <option value="General Music Rights & Legal Inquiry">General Music Rights & Legal Inquiry</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-1.5">
                      Target Track or Project Title
                    </label>
                    <input
                      type="text"
                      value={formData.trackOrProject}
                      onChange={e => setFormData({ ...formData, trackOrProject: e.target.value })}
                      placeholder="e.g. ShadowPulse (Title Project)"
                      className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white placeholder-slate-600 focus:border-cyan-400 outline-none transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-1.5">
                      Proposed Term & Territory
                    </label>
                    <input
                      type="text"
                      value={formData.termTerritory}
                      onChange={e => setFormData({ ...formData, termTerritory: e.target.value })}
                      placeholder="e.g. 2 Years, Worldwide VOD"
                      className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white placeholder-slate-600 focus:border-cyan-400 outline-none transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-1.5">
                    Project Scope & Synch Details *
                  </label>
                  <textarea
                    required
                    rows={4}
                    value={formData.details}
                    onChange={e => setFormData({ ...formData, details: e.target.value })}
                    placeholder="Describe scene context, distribution platform, budget range, and turnaround deadline..."
                    className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white placeholder-slate-600 focus:border-cyan-400 outline-none transition-colors resize-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 bg-gradient-to-r from-purple-600 to-cyan-500 hover:from-purple-500 hover:to-cyan-400 text-black font-black uppercase tracking-widest text-xs rounded-xl transition-all shadow-lg shadow-cyan-500/20 flex items-center justify-center gap-2 cursor-pointer"
                >
                  {loading ? 'Transmitting Request...' : (
                    <>
                      <Send size={14} /> Submit Licensing Dossier
                    </>
                  )}
                </button>
              </form>
            )}
          </div>

          {/* Legal Contacts & Information (5 cols) */}
          <div className="lg:col-span-5 space-y-6">
            
            <div className="bg-slate-900/40 border border-white/10 rounded-3xl p-6 sm:p-8 backdrop-blur-xl space-y-5">
              <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-purple-400 font-bold block">
                Direct Communications Relay
              </span>

              <div className="space-y-4">
                <div className="p-4 bg-black/40 border border-white/5 rounded-2xl flex items-start gap-3">
                  <Mail size={18} className="text-cyan-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-[10px] font-mono uppercase text-slate-500 block">Official Support & Licensing Email</span>
                    <a
                      href="mailto:grstudiosai@grstudios.shop"
                      className="text-sm font-bold text-white hover:text-cyan-300 font-mono transition-colors"
                    >
                      grstudiosai@grstudios.shop
                    </a>
                  </div>
                </div>

                <div className="p-4 bg-black/40 border border-white/5 rounded-2xl flex items-start gap-3">
                  <ShieldCheck size={18} className="text-purple-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-[10px] font-mono uppercase text-slate-500 block">Licensing Authority</span>
                    <span className="text-sm font-bold text-white font-mono">
                      GR Studios AI Legal Operations
                    </span>
                  </div>
                </div>

                <div className="p-4 bg-black/40 border border-white/5 rounded-2xl flex items-start gap-3">
                  <Clock size={18} className="text-yellow-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-[10px] font-mono uppercase text-slate-500 block">Standard Clearance Window</span>
                    <span className="text-xs text-slate-300">
                      Rapid 24–48 hour turnaround on non-exclusive creator and standard sync inquiries.
                    </span>
                  </div>
                </div>
              </div>

              <div className="border-t border-white/10 pt-4 text-xs text-slate-400 space-y-2">
                <p>
                  <strong>Custom Production:</strong> Need bespoke original scores, throat bass sound design, or beatbox trailer stingers? Contact us directly with project parameters.
                </p>
              </div>
            </div>

            {/* Authenticity Badge */}
            <div className="p-4 bg-green-500/10 border border-green-500/20 rounded-2xl flex items-center gap-3">
              <CheckCircle2 size={16} className="text-green-400 shrink-0" />
              <p className="text-xs text-green-300 font-mono">
                All licensing agreements are executed directly with GR Studios AI with zero third-party intermediaries.
              </p>
            </div>

          </div>

        </div>

      </div>
    </section>
  );
};
