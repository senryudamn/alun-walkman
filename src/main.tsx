import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { MiniWidget } from './components/MiniWidget';
import { I18nProvider } from './i18n/I18nContext';
import './styles/app.css';

const isMiniRoute = typeof window !== 'undefined' && window.location.hash === '#mini';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <I18nProvider>{isMiniRoute ? <MiniWidget /> : <App />}</I18nProvider>
  </StrictMode>
);
