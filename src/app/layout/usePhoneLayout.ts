import { useEffect } from 'react';
import { useUi } from '../uiStore';
import { PHONE_QUERY } from './phoneLayout';

/** Keeps `useUi().phone` in sync with the window width (rotating a phone, resizing a window). */
export function usePhoneLayout(): boolean {
  useEffect(() => {
    const query = window.matchMedia?.(PHONE_QUERY);
    if (!query) return;
    const update = () => useUi.getState().setPhone(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return useUi((s) => s.phone);
}
