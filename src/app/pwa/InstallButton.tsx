import { Icon } from '../../icons/Icon';
import { usePwa } from './pwaStore';

/** "Install app" button, only rendered while the browser offers installing. See docs/setup/PWA and Release.md#Install */
export function InstallButton({ variant }: { variant: 'toolbar' | 'settings' }) {
  const available = usePwa((s) => !!s.installEvent);
  if (!available) return null;
  const install = () => void usePwa.getState().install();
  return variant === 'toolbar' ? (
    <button type="button" className="icon-button" onClick={install} title="Install Dungeon Manager as an app">
      <Icon name="download" label="Install app" />
    </button>
  ) : (
    <button type="button" className="secondary-button" onClick={install}>
      <Icon name="download" size={16} />
      Install app
    </button>
  );
}
