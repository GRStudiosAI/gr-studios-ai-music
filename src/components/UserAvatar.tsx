import React, { useState, useEffect } from 'react';

interface UserAvatarProps {
  photoURL?: string | null;
  displayName?: string | null;
  email?: string | null;
  size?: number;
  className?: string;
}

function isValidMediaUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed === 'Cover banner' || trimmed === 'null' || trimmed === 'undefined' || trimmed === '[object Object]') {
    return false;
  }
  return true;
}

function getResizedAvatarUrl(url?: string | null, targetSize: number = 64) {
  if (!url) return '';
  if (url.includes('googleusercontent.com') && url.includes('=s96-c')) {
    return url.replace('=s96-c', `=s${targetSize}-c`);
  }
  return url;
}

export function UserAvatar({ photoURL, displayName, email, size = 32, className = '' }: UserAvatarProps) {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [photoURL]);

  const hasValidPhoto = isValidMediaUrl(photoURL);
  const srcUrl = hasValidPhoto ? getResizedAvatarUrl(photoURL, size) : '';
  const letter = (displayName || email || 'U').charAt(0).toUpperCase();

  if (!srcUrl || hasError) {
    return (
      <div
        className={`rounded-full aspect-square flex items-center justify-center bg-cyan-500/20 text-cyan-400 font-bold border border-cyan-500/40 shrink-0 overflow-hidden ${className}`}
        style={{ width: `${size}px`, height: `${size}px`, fontSize: `${Math.max(10, Math.floor(size * 0.4))}px` }}
      >
        {letter}
      </div>
    );
  }

  return (
    <img
      src={srcUrl}
      alt={displayName || 'User Avatar'}
      className={`rounded-full aspect-square object-cover flex-shrink-0 overflow-hidden ${className}`}
      style={{ width: `${size}px`, height: `${size}px` }}
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      onError={() => {
        setHasError(true);
      }}
    />
  );
}

export default UserAvatar;
