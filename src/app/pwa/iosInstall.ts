import { currentEnv, isAppleMobile } from '../../features/campaign/browserSupport';
import { confirm } from '../dialogs/confirmStore';

/** iPhone / iPad browsers cannot fire `beforeinstallprompt`; installing is done by hand from the share sheet. */
export function isIosInstallable(installed: boolean): boolean {
  return !installed && isAppleMobile(currentEnv());
}

export const IOS_INSTALL_STEPS =
  'In Safari, tap the Share button (the square with an arrow), choose “Add to Home Screen” and tap Add. ' +
  'The app then opens full screen, works offline and keeps your browser-stored campaigns safe from being cleared. ' +
  'Other iOS browsers can do this too: look for “Add to Home Screen” in their share menu.';

/** Explains how to install on iOS (there is no install prompt to show). */
export function showIosInstallHelp(): Promise<boolean> {
  return confirm({
    title: 'Add to Home Screen',
    message: IOS_INSTALL_STEPS,
    confirmLabel: 'Got it',
    cancelLabel: 'Close',
  });
}
