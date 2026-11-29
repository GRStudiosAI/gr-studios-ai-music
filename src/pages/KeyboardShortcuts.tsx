import { motion } from 'motion/react';
import { Keyboard, ArrowLeft, Command } from 'lucide-react';
import { Link } from 'react-router-dom';

const SHORTCUTS = [
  { key: 'Space', action: 'Play / Pause Track' },
  { key: 'K', action: 'Play / Pause Track' },
  { key: 'L', action: 'Seek Forward 10s' },
  { key: 'J', action: 'Seek Backward 10s' },
  { key: 'N', action: 'Next Track in Queue' },
  { key: 'P', action: 'Previous Track in Queue' },
  { key: 'M', action: 'Toggle Mute' },
  { key: 'F', action: 'Toggle Fullscreen Player' },
  { key: '/', action: 'Focus Search Field' },
  { key: 'Esc', action: 'Close Active Menu or Modal' },
];

export default function KeyboardShortcuts() {
  return (
    <div className="min-h-screen bg-slate-950 pt-24 pb-20 font-mono">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8">
        
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center space-y-4 mb-12"
        >
          <div className="w-16 h-16 bg-cyber-cyan/10 rounded-2xl flex items-center justify-center text-cyber-cyan mx-auto border border-cyber-cyan/20">
            <Keyboard size={32} />
          </div>
          <h1 className="text-3xl font-black text-white uppercase tracking-tight italic">Keyboard Shortcuts</h1>
          <p className="text-slate-500 text-[10px] uppercase tracking-widest font-bold">Optimize your workflow within the ecosystem</p>
        </motion.div>

        <div className="bg-slate-900/60 border border-white/5 rounded-3xl overflow-hidden shadow-2xl">
          <div className="p-4 bg-slate-900 border-b border-white/10 flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Command</span>
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 text-right">Shortcut</span>
          </div>
          
          <div className="divide-y divide-white/5">
            {SHORTCUTS.map((s, i) => (
              <div key={i} className="p-4 flex items-center justify-between hover:bg-white/5 transition-colors">
                <span className="text-xs text-slate-300 uppercase font-bold">{s.action}</span>
                <kbd className="px-3 py-1 bg-black rounded-lg border border-white/10 text-cyber-cyan font-mono text-[10px] font-black shadow-inner">
                  {s.key}
                </kbd>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-12 text-center space-y-8">
           <div className="p-4 bg-cyber-cyan/5 border border-cyber-cyan/20 rounded-xl inline-block max-w-sm">
             <p className="text-[9px] text-cyber-cyan uppercase leading-relaxed font-bold tracking-wider">
               NOTE: SOME SHORTCUTS MAY BE INTERCEPTED BY BROWSER OVERRIDES OR SYSTEM COMMANDS.
             </p>
           </div>
           
           <div>
             <Link 
               to="/" 
               className="inline-flex items-center gap-2 text-[10px] font-black text-white uppercase tracking-widest hover:text-cyber-cyan transition-colors"
             >
               <ArrowLeft size={14} /> Return to Nexus
             </Link>
           </div>
        </div>

      </div>
    </div>
  );
}
