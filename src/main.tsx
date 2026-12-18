import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/alegreya-sans/400.css';
import '@fontsource/alegreya-sans/500.css';
import '@fontsource/alegreya-sans/700.css';
import '@fontsource-variable/alegreya';
import './extensions';
import App from './App';
import { registerPwa } from './app/pwa/registerPwa';
import './styles/theme.css';
import './styles/global.css';
import './styles/phone.css';

registerPwa();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
