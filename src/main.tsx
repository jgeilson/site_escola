import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Polyfill process for the browser
if (typeof window !== 'undefined') {
  (window as any).process = { 
    env: { 
      NODE_ENV: import.meta.env.MODE,
      GEMINI_API_KEY: (import.meta as any).env?.VITE_GEMINI_API_KEY || ''
    } 
  };
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
