import { motion } from 'motion/react';
import { Shield, Copyright, FileText, AlertTriangle, ExternalLink, Mail, Gavel, Scale } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function CopyrightPage() {
  return (
    <div className="min-h-screen bg-slate-950 pt-24 pb-20 font-mono">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Hero Section */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center space-y-6 mb-16"
        >
          <div className="w-16 h-16 bg-cyber-purple/10 rounded-2xl flex items-center justify-center text-cyber-purple mx-auto border border-cyber-purple/20">
            <Copyright size={32} />
          </div>
          <div className="space-y-2">
            <h1 className="text-4xl font-black text-white uppercase tracking-tight italic">Copyright &amp; IP Center</h1>
            <p className="text-slate-400 text-sm uppercase tracking-widest leading-relaxed max-w-xl mx-auto">
              Protecting digital creators and intellectual property in the GR Studios AI ecosystem.
            </p>
          </div>
        </motion.div>

        {/* Info Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-12">
          
          <div className="p-8 bg-slate-900/60 border border-white/5 rounded-3xl space-y-4 hover:border-cyber-purple/30 transition-colors group">
            <div className="w-12 h-12 bg-white/5 rounded-xl flex items-center justify-center text-cyber-purple group-hover:neon-text-purple transition-all">
              <FileText size={24} />
            </div>
            <h3 className="text-lg font-bold text-white uppercase">Copyright Policy</h3>
            <p className="text-xs text-slate-400 leading-relaxed uppercase tracking-wider">
              Review our comprehensive guidelines on how intellectual property is managed, protected, and licensed on our platform.
            </p>
            <Link to="/legal/ip-policy" className="inline-flex items-center gap-2 text-[10px] font-bold text-cyber-purple hover:text-white uppercase tracking-widest transition-colors pt-2">
              Read Policy <ExternalLink size={12} />
            </Link>
          </div>

          <div className="p-8 bg-slate-900/60 border border-white/5 rounded-3xl space-y-4 hover:border-red-500/30 transition-colors group">
            <div className="w-12 h-12 bg-white/5 rounded-xl flex items-center justify-center text-red-400 group-hover:text-red-300 transition-all">
              <AlertTriangle size={24} />
            </div>
            <h3 className="text-lg font-bold text-white uppercase">Report Infringement</h3>
            <p className="text-xs text-slate-400 leading-relaxed uppercase tracking-wider">
              If you believe your copyrighted work has been used without authorization, use our reporting protocol to initiate an investigation.
            </p>
            <Link to="/legal/report-infringement" className="inline-flex items-center gap-2 text-[10px] font-bold text-red-400 hover:text-white uppercase tracking-widest transition-colors pt-2">
              Submit Report <ExternalLink size={12} />
            </Link>
          </div>

        </div>

        {/* DMCA Section */}
        <div className="bg-slate-900/40 border border-white/5 rounded-3xl p-8 space-y-6">
          <div className="flex items-center gap-3 border-b border-white/5 pb-4">
            <Gavel size={20} className="text-slate-500" />
            <h2 className="text-xl font-bold text-white uppercase italic">DMCA Compliance</h2>
          </div>
          
          <div className="space-y-4 text-xs text-slate-400 leading-relaxed uppercase tracking-wider">
            <p>
              GR Studios AI respects the intellectual property rights of others and expects its users to do the same. 
              In accordance with the Digital Millennium Copyright Act of 1998, we respond expeditiously to claims 
              of copyright infringement.
            </p>
            <p>
              For formal DMCA notices, please contact our designated agent through the official reporting channels 
              or at the following relay:
            </p>
            <div className="p-4 bg-black/40 rounded-xl border border-white/5 text-slate-300 font-mono">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-slate-500 w-24 uppercase font-bold text-[9px]">Recipient:</span>
                <span className="text-cyber-purple">GR Studios AI Legal Dept</span>
              </div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-slate-500 w-24 uppercase font-bold text-[9px]">Relay:</span>
                <span className="text-white">grstudiosai@grstudios.shop</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-slate-500 w-24 uppercase font-bold text-[9px]">Subject:</span>
                <span className="text-white">FORMAL_COPYRIGHT_CLAIM</span>
              </div>
            </div>
          </div>
          
          <div className="pt-4 flex flex-wrap gap-4">
             <Link 
               to="/legal/copyright-info" 
               className="px-6 py-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-[10px] font-bold text-white uppercase tracking-widest transition-all"
             >
               Full Copyright Terms
             </Link>
             <Link 
               to="/support" 
               className="px-6 py-3 bg-cyber-purple/20 hover:bg-cyber-purple/30 border border-cyber-purple/30 rounded-xl text-[10px] font-bold text-cyber-purple hover:text-white uppercase tracking-widest transition-all"
             >
               Legal Support Center
             </Link>
          </div>
        </div>

        {/* Notice Footer */}
        <div className="mt-12 text-center">
          <p className="text-[9px] text-slate-600 uppercase tracking-widest leading-relaxed">
            NOTICE: This information is for educational purposes and does not constitute legal advice. <br />
            Consult with a qualified attorney for specific legal inquiries.
          </p>
        </div>

      </div>
    </div>
  );
}
