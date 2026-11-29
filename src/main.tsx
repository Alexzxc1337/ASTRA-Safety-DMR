import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);

// Install the service worker so the app opens offline and installs to the home screen.
if ('serviceWorker' in navigator) {
  registerSW({ immediate: true });
}
