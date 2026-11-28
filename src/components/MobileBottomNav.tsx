import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Home, Rss, Search, Library, Download } from 'lucide-react';
import { musicNavigation } from '../../../packages/shared-config/src/index.ts';

const navigationIcons = { home: Home, feed: Rss, search: Search, library: Library, downloads: Download };

export const MobileBottomNav: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const pathname = location.pathname;

  const isActive = (path: string) => {
    if (path === '/' && pathname === '/') return true;
    if (path !== '/' && pathname.startsWith(path)) return true;
    return false;
  };

  const navItems = musicNavigation.mobileBottom.map((key) => ({
    ...musicNavigation.items[key],
    icon: navigationIcons[key as keyof typeof navigationIcons],
  }));

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-[160] bg-slate-950/95 backdrop-blur-xl border-t border-white/10 px-2 py-1.5 flex items-center justify-around shadow-2xl pb-[calc(0.375rem+env(safe-area-inset-bottom))]">
      {navItems.map((item) => {
        const Icon = item.icon;
        const active = isActive(item.path);
        return (
          <button
            key={item.label}
            onClick={() => navigate(item.path)}
            className={`flex flex-col items-center justify-center py-1 px-2 transition-colors cursor-pointer ${
              active ? 'text-cyan-400 font-bold' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Icon size={20} className={active ? 'stroke-[2.5]' : 'stroke-[1.75]'} />
            <span className="text-[10px] tracking-tight mt-0.5 uppercase font-mono">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
};
