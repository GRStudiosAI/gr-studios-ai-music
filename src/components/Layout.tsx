import { ReactNode, useEffect } from 'react';
import Navbar from './Navbar';
import { MobileBottomNav } from './MobileBottomNav';
import { OfflineIndicator } from './OfflineIndicator';
import { useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';

interface LayoutProps {
  children: ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  const { pathname } = useLocation();
  const isUploadRoute = pathname === '/upload' || pathname.startsWith('/upload/') || pathname === '/music/upload';

  useEffect(() => {
    window.scrollTo(0, 0);

    // Dynamic canonical URL update for client-side navigation
    let canonicalLink = document.querySelector("link[rel='canonical']") as HTMLLinkElement | null;
    if (!canonicalLink) {
      canonicalLink = document.createElement('link');
      canonicalLink.setAttribute('rel', 'canonical');
      document.head.appendChild(canonicalLink);
    }
    const cleanPath = pathname === '/' ? '' : pathname;
    canonicalLink.setAttribute('href', `https://music.grstudios.shop${cleanPath}`);
  }, [pathname]);

  return (
    <div className="min-h-screen bg-cyber-bg flex flex-col selection:bg-cyber-cyan selection:text-black">
      <Navbar />
      <main className={`flex-grow min-w-0 pt-16 sm:pt-20 w-full max-w-full ${isUploadRoute ? 'pb-6' : 'pb-20 sm:pb-36'}`}>
        <AnimatePresence mode="wait">
          <motion.div
            key={pathname}
            initial={false}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="w-full min-w-0 max-w-full px-2 sm:px-6 box-border"
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>
      {!isUploadRoute && <MobileBottomNav />}
      <OfflineIndicator />
    </div>
  );
}
