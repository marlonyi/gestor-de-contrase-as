import React from 'react';
import ReactDOM from 'react-dom/client';
// Tipografías empaquetadas localmente (la app nunca sale a la red)
import '@fontsource-variable/oxanium';
import '@fontsource-variable/manrope';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/600.css';
import 'lenis/dist/lenis.css';
import { App } from './App';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
