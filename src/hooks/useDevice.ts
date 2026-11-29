import { useState, useEffect } from 'react';

export function useDevice() {
  const [isMobileOrTabletOS, setIsMobileOrTabletOS] = useState(() => {
    if (typeof window === 'undefined') return false;
    const ua = navigator.userAgent;
    const isMobileUA = /Android|iPhone|iPad|iPod|Tablet|Mobile|webOS/i.test(ua);
    const isIPad = (ua.includes('Macintosh') || ua.includes('MacIntel')) && navigator.maxTouchPoints > 1;
    // Exclude Windows touch laptops but catch narrow touch devices (like small tablets/phones with desktop UA)
    const isSmallTouchMobile = window.innerWidth <= 1024 && navigator.maxTouchPoints > 0 && !/Windows/i.test(ua);
    return isMobileUA || isIPad || isSmallTouchMobile;
  });

  const [isPortrait, setIsPortrait] = useState(() => {
    if (typeof window === 'undefined') return true;
    return window.matchMedia("(orientation: portrait)").matches;
  });

  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout>;

    const updateStatus = () => {
      const ua = navigator.userAgent;
      const isMobileUA = /Android|iPhone|iPad|iPod|Tablet|Mobile|webOS/i.test(ua);
      const isIPad = (ua.includes('Macintosh') || ua.includes('MacIntel')) && navigator.maxTouchPoints > 1;
      const isSmallTouchMobile = window.innerWidth <= 1024 && navigator.maxTouchPoints > 0 && !/Windows/i.test(ua);
      
      const mobileStatus = isMobileUA || isIPad || isSmallTouchMobile;
      const portraitStatus = window.matchMedia("(orientation: portrait)").matches;

      setIsMobileOrTabletOS(mobileStatus);
      setIsPortrait(portraitStatus);

      // Sync with body class for CSS overrides
      if (mobileStatus) {
        document.body.classList.add('mobile-os');
      } else {
        document.body.classList.remove('mobile-os');
      }
    };

    const handleResize = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(updateStatus, 100);
    };

    updateStatus(); // Immediate first run to prevent flickers
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      clearTimeout(timeoutId);
    };
  }, []);

  return { 
    isMobileOrTabletOS, 
    isPortrait,
    isLandscape: !isPortrait,
    showDesktopOrb: !isMobileOrTabletOS,
    showAIChatContainer: isMobileOrTabletOS && isPortrait
  };
}
