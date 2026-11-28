import { Mail, MapPin, Phone, Globe, MessageCircle, Send } from 'lucide-react';
import { useBranding } from '../contexts/BrandingContext';

export default function ContactContent() {
  const { branding } = useBranding();
  const { content } = branding;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 md:gap-16">
      {/* Contact Info */}
      <div className="space-y-8 md:space-y-12">
        <div className="space-y-6 md:space-y-8">
          <h2 className="text-xl md:text-2xl font-bold uppercase italic flex items-center gap-3 md:gap-4">
            <span className="w-4 md:w-8 h-[1px] bg-cyber-purple" />
            Direct Channels
          </h2>
          
          <div className="grid grid-cols-2 sm:grid-cols-2 gap-3 md:gap-6">
            <div className="glass-panel p-4 md:p-6 border-white/5 group hover:border-cyber-purple/50 transition-all rounded-lg md:rounded-none">
              <Mail className="text-cyber-purple mb-2 md:mb-4 group-hover:neon-text-purple transition-all w-5 h-5 md:w-6 md:h-6" />
              <h3 className="font-bold text-white mb-1 md:mb-2 italic text-[11px] md:text-base leading-tight">Legal Inquiries</h3>
              <p className="text-[9px] md:text-xs text-gray-500 font-mono italic break-words">{content.contact.legalEmail}</p>
            </div>
            <div className="glass-panel p-4 md:p-6 border-white/5 group hover:border-cyber-cyan/50 transition-all rounded-lg md:rounded-none">
              <MessageCircle className="text-cyber-cyan mb-2 md:mb-4 group-hover:neon-text-cyan transition-all w-5 h-5 md:w-6 md:h-6" />
              <h3 className="font-bold text-white mb-1 md:mb-2 italic text-[11px] md:text-base leading-tight">General Support</h3>
              <p className="text-[9px] md:text-xs text-gray-500 font-mono italic break-words">{content.contact.supportEmail}</p>
            </div>
            <div className="glass-panel p-4 md:p-6 border-white/5 group hover:border-white/20 transition-all rounded-lg md:rounded-none">
              <Phone className="text-white mb-2 md:mb-4 opacity-50 transition-all w-5 h-5 md:w-6 md:h-6" />
              <h3 className="font-bold text-white mb-1 md:mb-2 italic text-[11px] md:text-base leading-tight">Emergency Core</h3>
              <p className="text-[9px] md:text-xs text-gray-500 font-mono italic break-words">{content.contact.phone}</p>
            </div>
            <div className="glass-panel p-4 md:p-6 border-white/5 group hover:border-white/20 transition-all rounded-lg md:rounded-none">
              <Globe className="text-white mb-2 md:mb-4 opacity-50 transition-all w-5 h-5 md:w-6 md:h-6" />
              <h3 className="font-bold text-white mb-1 md:mb-2 italic text-[11px] md:text-base leading-tight">Satellite Ops</h3>
              <p className="text-[9px] md:text-xs text-gray-500 font-mono italic">Broadcasting Global</p>
            </div>
          </div>
        </div>

        <div className="space-y-4 md:space-y-8">
          <h2 className="text-xl md:text-2xl font-bold uppercase italic flex items-center gap-3 md:gap-4">
            <span className="w-4 md:w-8 h-[1px] bg-cyber-cyan" />
            Primary Node
          </h2>
          <div className="glass-panel p-5 md:p-8 border-white/5 relative overflow-hidden group rounded-xl md:rounded-none">
            <MapPin className="text-cyber-cyan mb-3 md:mb-4 w-6 h-6 md:w-8 md:h-8" />
            <h3 className="text-sm md:text-xl font-bold text-white mb-2 md:mb-4 italic">GR Studios AI Operations</h3>
            <p className="text-[11px] md:text-sm text-gray-400 font-light italic leading-relaxed whitespace-pre-line">
              {content.contact.address}
            </p>
            <div className="absolute top-0 right-0 w-32 h-full bg-cyber-cyan/5 -skew-x-12 translate-x-12 opacity-0 group-hover:opacity-100 transition-all" />
          </div>
        </div>
      </div>

      {/* Contact Form */}
      <div className="glass-panel p-5 sm:p-10 neon-border-cyan relative w-full overflow-hidden rounded-xl md:rounded-none">
        <h2 className="text-xl md:text-2xl font-black mb-6 md:mb-8 uppercase text-center italic text-white">Initiate <span className="text-cyber-cyan">Upload</span></h2>
        <form className="space-y-4 md:space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 md:gap-6">
            <div className="space-y-1.5 md:space-y-2">
              <label htmlFor="sender-identity" className="text-xs font-mono text-cyan-300 uppercase tracking-wider ml-1 font-bold">Sender Identity</label>
              <input id="sender-identity" type="text" placeholder="FULL NAME" aria-label="Sender Identity" className="w-full bg-slate-900/90 border border-white/20 p-3.5 md:p-4 font-mono text-xs md:text-sm focus:ring-2 focus:ring-cyber-cyan outline-none text-white italic rounded-xl placeholder-slate-400" />
            </div>
            <div className="space-y-1.5 md:space-y-2">
              <label htmlFor="return-email" className="text-xs font-mono text-cyan-300 uppercase tracking-wider ml-1 font-bold">Return Email</label>
              <input id="return-email" type="email" placeholder="EMAIL ADDRESS" aria-label="Return Email" className="w-full bg-slate-900/90 border border-white/20 p-3.5 md:p-4 font-mono text-xs md:text-sm focus:ring-2 focus:ring-cyber-cyan outline-none text-white italic rounded-xl placeholder-slate-400" />
            </div>
          </div>
          <div className="space-y-1.5 md:space-y-2">
            <label htmlFor="transmission-subject" className="text-xs font-mono text-cyan-300 uppercase tracking-wider ml-1 font-bold">Transmission Subject</label>
            <select id="transmission-subject" aria-label="Transmission Subject" className="w-full bg-slate-900 border border-white/20 p-3.5 md:p-4 font-mono text-xs md:text-sm focus:ring-2 focus:ring-cyber-cyan outline-none text-white italic rounded-xl cursor-pointer">
              <option className="bg-slate-950 text-white">GENERAL_INQUIRY</option>
              <option className="bg-slate-950 text-white">LEGAL_DOCUMENTATION</option>
              <option className="bg-slate-950 text-white">PARTNERSHIP_REQUEST</option>
              <option className="bg-slate-950 text-white">SYSTEM_FAILURE_REPORT</option>
            </select>
          </div>
          <div className="space-y-1.5 md:space-y-2">
            <label htmlFor="data-payload" className="text-xs font-mono text-cyan-300 uppercase tracking-wider ml-1 font-bold">Data Payload</label>
            <textarea id="data-payload" aria-label="Data Payload" placeholder="ENTER MESSAGE CONTENT..." rows={4} className="w-full bg-slate-900/90 border border-white/20 p-3.5 md:p-4 font-mono text-xs md:text-sm focus:ring-2 focus:ring-cyber-cyan outline-none text-white italic rounded-xl placeholder-slate-400"></textarea>
          </div>
          <button className="w-full group relative overflow-hidden bg-cyber-cyan py-4 md:py-5 text-black font-display font-black uppercase tracking-[0.2em] text-xs md:text-sm rounded-xl transition-all hover:bg-cyan-300 cursor-pointer mt-2 shadow-lg shadow-cyan-500/25 min-h-[48px] flex items-center justify-center">
            <div className="flex items-center justify-center gap-2">
              <Send className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              EXECUTE TRANSMISSION
            </div>
          </button>
        </form>
      </div>
    </div>
  );
}
