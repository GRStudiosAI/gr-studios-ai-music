import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

const musicTheme = {
  color: {
    primary: '#9333ea',
    neonCyan: '#06b6d4',
    background: '#020617',
    surface: '#0f172a',
  },
  typography: {
    fontFamily: {
      sans: 'Inter, sans-serif',
      display: 'Orbitron, sans-serif',
      mono: 'JetBrains Mono, monospace',
    },
  },
};

for (const [name, value] of Object.entries(musicTheme.color)) {
  document.documentElement.style.setProperty(`--music-${name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`, value);
}
document.documentElement.style.setProperty('--music-font-sans', musicTheme.typography.fontFamily.sans);
document.documentElement.style.setProperty('--music-font-display', musicTheme.typography.fontFamily.display);
document.documentElement.style.setProperty('--music-font-mono', musicTheme.typography.fontFamily.mono);

if (!import.meta.env.DEV && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL })
      .catch((error) => {
      console.error('Music service worker registration failed:', error);
    });
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
