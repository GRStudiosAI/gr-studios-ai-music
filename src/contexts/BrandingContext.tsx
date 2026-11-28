import React, { createContext, useContext, useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { getHexColor, hexToRgb } from '../lib/colors';

interface BrandingSettings {
  siteName: string;
  tagline: string;
  primaryColor: string;
  accentColor: string;
  logoUrl?: string;
  faviconUrl?: string;
  content: {
    about: {
      hero: string;
      mission: string;
      commitment: string;
    };
    contact: {
      address: string;
      legalEmail: string;
      supportEmail: string;
      phone: string;
    };
    privacy: string;
    terms: string;
    dmca: string;
    aup: string;
  };
}

const defaultBranding: BrandingSettings = {
  siteName: "GR Studios Music",
  tagline: "SoundCloud-Style Music Stream & Discovery",
  primaryColor: "purple-600",
  accentColor: "amber-400",
  logoUrl: `${import.meta.env.BASE_URL}android-chrome-192x192.png`,
  faviconUrl: `${import.meta.env.BASE_URL}favicon.ico`,
  content: {
    about: {
      hero: "GR Studios AI was founded with a singular mission: to architect the infrastructure for a fully immersive digital reality. From high-precision watch faces to global computing grids, we build the protocols of tomorrow.",
      mission: "GR Studios AI was founded with a singular mission: to architect the infrastructure for a fully immersive digital reality.",
      commitment: "As we move toward the next decade, GR Studios AI is committed to absolute data sovereignty. We are developing decentralized storage protocols that put total control back into the hands of the individuals who build upon our platform."
    },
    contact: {
      address: "Vault Sector 7, GR Studios AI Plaza\nCyber District, Tokyo 150-0000\nJapan [Earth]",
      legalEmail: "grstudiosai@grstudios.shop",
      supportEmail: "grstudiosai@grstudios.shop",
      phone: "+81 (0) 3-CORE-NODE"
    },
    privacy: "GR Studios AI collects information necessary to provide ultra-low latency cloud services and customized AI experiences.",
    terms: "By accessing GR Studios AI services, you certify that your digital identity is verified.",
    dmca: "GR Studios AI respects the intellectual property rights of all digital creators.",
    aup: "You may not use GR Studios AI infrastructure to conduct cyber-warfare."
  }
};

interface BrandingContextType {
  branding: BrandingSettings;
  loading: boolean;
}

const BrandingContext = createContext<BrandingContextType | undefined>(undefined);

export function BrandingProvider({ children }: { children: React.ReactNode }) {
  const [branding, setBranding] = useState<BrandingSettings>(defaultBranding);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'settings', 'branding'), (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data() || {};
        
        const cleanUrl = (url?: string) => {
          if (!url) return '';
          let processed = url;
          if (processed.startsWith('/public/')) {
            processed = processed.substring(7);
          }
          return processed;
        };

        const resolvedLogo = defaultBranding.logoUrl;
        const resolvedFavicon = defaultBranding.faviconUrl;

        const mergedData: BrandingSettings = {
          ...defaultBranding,
          ...data,
          siteName: data.siteName || defaultBranding.siteName,
          tagline: data.tagline || defaultBranding.tagline,
          primaryColor: data.primaryColor || defaultBranding.primaryColor,
          accentColor: data.accentColor || defaultBranding.accentColor,
          logoUrl: resolvedLogo,
          faviconUrl: resolvedFavicon,
          content: {
            ...defaultBranding.content,
            ...(data.content || {}),
            about: {
              ...defaultBranding.content.about,
              ...(data.content?.about || {})
            },
            contact: {
              ...defaultBranding.content.contact,
              ...(data.content?.contact || {}),
              legalEmail: "grstudiosai@grstudios.shop",
              supportEmail: "grstudiosai@grstudios.shop"
            },
            privacy: data.content?.privacy || defaultBranding.content.privacy,
            terms: data.content?.terms || defaultBranding.content.terms,
            dmca: data.content?.dmca || defaultBranding.content.dmca,
            aup: data.content?.aup || defaultBranding.content.aup,
          }
        };
        setBranding(mergedData);
        
        // Update CSS Variables for dynamic styling
        const root = document.documentElement;
        const primaryHex = getHexColor(mergedData.primaryColor, '#9333ea');
        const accentHex = getHexColor(mergedData.accentColor, '#22d3ee');
        
        root.style.setProperty('--primary-color', primaryHex);
        root.style.setProperty('--accent-color', accentHex);
        root.style.setProperty('--primary-color-rgb', hexToRgb(primaryHex));
        root.style.setProperty('--accent-color-rgb', hexToRgb(accentHex));
        
        // The Music subdomain owns its icons. Keep static, size-specific links;
        // shared branding updates must never reload or replace them.

      }
      setLoading(false);
    }, (error) => {
      console.error("Error fetching branding:", error);
      setLoading(false);
    });

    return () => unsub();
  }, []);

  return (
    <BrandingContext.Provider value={{ branding, loading }}>
      {children}
    </BrandingContext.Provider>
  );
}

export function useBranding() {
  const context = useContext(BrandingContext);
  if (context === undefined) {
    throw new Error('useBranding must be used within a BrandingProvider');
  }
  return context;
}
