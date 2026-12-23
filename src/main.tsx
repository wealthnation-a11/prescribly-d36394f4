import { createRoot } from 'react-dom/client'
import { AdProvider } from "@/components/ads/AdProvider";
import App from './App.tsx'
import './index.css'
import './i18n';

// Initialize native plugins for Capacitor
import { initializeNativePlugins } from './lib/nativePlugins';

initializeNativePlugins();

createRoot(document.getElementById("root")!).render(
  <AdProvider>
    <App />
  </AdProvider>
);
