import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource-variable/oxanium';
import '@fontsource-variable/manrope';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/600.css';
import '../renderer/index.css';
import './web.css';
import { WebApp } from './WebApp';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <WebApp />
  </React.StrictMode>
);

// Guarda la página en el celular para que abra sin internet (solo en la versión publicada)
if ('serviceWorker' in navigator && !['5173', '5174'].includes(location.port)) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
