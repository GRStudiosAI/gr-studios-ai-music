import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { musicTheme } from '../../packages/shared-config/src/index.ts';

for (const [name, value] of Object.entries(musicTheme.color)) {
  document.documentElement.style.setProperty(`--music-${name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`, value);
}
document.documentElement.style.setProperty('--music-font-sans', musicTheme.typography.fontFamily.sans);
document.documentElement.style.setProperty('--music-font-display', musicTheme.typography.fontFamily.display);
document.documentElement.style.setProperty('--music-font-mono', musicTheme.typography.fontFamily.mono);

if (!import.meta.env.DEV && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/music-sw.js', { scope: '/' }).catch((error) => {
      console.error('Music service worker registration failed:', error);
    });
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
