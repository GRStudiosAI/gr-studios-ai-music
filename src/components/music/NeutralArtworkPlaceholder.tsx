import React from 'react';
import { Music } from 'lucide-react';

interface NeutralArtworkPlaceholderProps {
  className?: string;
  iconSize?: number;
}

export const NeutralArtworkPlaceholder: React.FC<NeutralArtworkPlaceholderProps> = ({ 
  className = "w-full h-full", 
  iconSize = 24 
}) => {
  return (
    <div className={`flex flex-col items-center justify-center bg-slate-800 border border-white/5 ${className}`}>
      <div className="p-3 rounded-full bg-slate-900/50 text-slate-500 border border-white/5 shadow-inner">
        <Music size={iconSize} className="opacity-40" />
      </div>
    </div>
  );
};
