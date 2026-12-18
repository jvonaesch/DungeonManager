import { useEffect } from 'react';
import { useMenuStore } from '../menu/menuStore';
import { useUi } from '../uiStore';
import { useWorkspace } from '../../features/workspace/workspaceStore';
import { canGo, goInHistory } from '../../features/workspace/tabHistory';

/**
 * What the Back button of a phone does, one step per press, first match wins: close the open context menu, close the
 * topmost popup or dialog, close the files popup, go back in the tab history. Returns whether it did something; with
 * nothing to undo the press leaves the app. See docs/ui/Phone Layout.md#Back button
 */
export function handleBack(): boolean {
  if (useMenuStore.getState().open) {
    useMenuStore.setState({ open: null });
    return true;
  }
  const dialogs = document.querySelectorAll<HTMLDialogElement>('dialog[open]');
  if (dialogs.length) {
    dialogs[dialogs.length - 1].close();
    return true;
  }
  if (useUi.getState().filesOpen) {
    useUi.getState().setFilesOpen(false);
    return true;
  }
  const { api } = useWorkspace.getState();
  const group = api?.activeGroup;
  if (api && group && canGo(group.id, 'back')) {
    goInHistory(api, group.id, 'back');
    return true;
  }
  return false;
}

/**
 * The Back button of Android (and the back gesture) in the phone layout. A page that is the only entry of the history
 * would be left at once, so one entry is pushed on top of it: Back removes that entry, `handleBack()` does its step and
 * the entry is pushed again. When there is nothing left to go back in, Back goes on to leave the app as usual.
 */
export function useBackButton(): void {
  const phone = useUi((s) => s.phone);
  useEffect(() => {
    if (!phone) return;
    const arm = () => window.history.pushState({ dm: 'back' }, '');
    arm();
    const onPop = () => {
      if (handleBack()) arm();
      else {
        window.removeEventListener('popstate', onPop);
        window.history.back();
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [phone]);
}
