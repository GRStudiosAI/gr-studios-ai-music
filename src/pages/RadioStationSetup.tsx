import React from 'react';
import { Radio, AlertTriangle } from 'lucide-react';

export default function RadioStationSetup() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
      <div className="bg-slate-900 border border-purple-500/30 rounded-3xl p-8 space-y-6">
        <div className="flex items-center gap-4">
          <div className="p-4 bg-purple-500/20 rounded-2xl">
            <Radio size={32} className="text-purple-400" />
          </div>
          <div>
            <h1 className="text-3xl font-black text-white uppercase tracking-tight">
              Radio Station Setup
            </h1>
            <div className="inline-flex items-center gap-2 px-2 py-0.5 mt-1 rounded-md text-xs font-mono bg-amber-500/20 text-amber-300 border border-amber-500/40">
              <AlertTriangle size={12} />
              <span>BETA</span>
            </div>
          </div>
        </div>

        <div className="bg-slate-950 p-6 rounded-2xl border border-white/10 space-y-4">
          <h2 className="text-lg font-bold text-white font-mono">Status</h2>
          <p className="text-sm text-slate-300 font-mono">
            The radio station creation and management feature is currently in BETA. 
            Functionality is limited as we refine the broadcast systems.
          </p>
        </div>
      </div>
    </div>
  );
}
