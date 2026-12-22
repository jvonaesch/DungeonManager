import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/alegreya-sans/400.css';
import '@fontsource/alegreya-sans/500.css';
import '@fontsource/alegreya-sans/700.css';
import '@fontsource-variable/alegreya';
import './extensions';
import { registerBuiltinCommands } from './features/commands/builtin';
import { loadInstalledExtensions } from './extensions/external/loader';
import App from './App';
import { registerPwa } from './app/pwa/registerPwa';
import { installLongPressContextMenu } from './app/longPress';
import './styles/theme.css';
import './styles/global.css';
import './styles/phone.css';
import './styles/print.css';

registerPwa();
installLongPressContextMenu();
registerBuiltinCommands();

// Imported extensions register before the first render, so a campaign of their system opens with its own sheets.
void loadInstalledExtensions().finally(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});
