import { afterEach, describe, expect, it } from 'vitest';
import { useMenuStore } from '../menu/menuStore';
import { useUi } from '../uiStore';
import { handleBack } from './useBackButton';

afterEach(() => {
  document.body.innerHTML = '';
  useMenuStore.setState({ open: null });
  useUi.setState({ filesOpen: false });
});

describe('handleBack', () => {
  it('does nothing (leaves the app) when there is nothing to close', () => {
    expect(handleBack()).toBe(false);
  });

  it('closes the menu first, then the files popup', () => {
    useMenuStore.setState({ open: { x: 0, y: 0, items: [], label: 'm' } });
    useUi.setState({ filesOpen: true });
    expect(handleBack()).toBe(true);
    expect(useMenuStore.getState().open).toBeNull();
    expect(useUi.getState().filesOpen).toBe(true);
    expect(handleBack()).toBe(true);
    expect(useUi.getState().filesOpen).toBe(false);
  });

  it('closes the topmost open dialog', () => {
    document.body.innerHTML = '<dialog open id="a"></dialog><dialog open id="b"></dialog>';
    const closed: string[] = [];
    document.querySelectorAll('dialog').forEach((d) => {
      d.close = () => {
        closed.push(d.id);
        d.removeAttribute('open');
      };
    });
    expect(handleBack()).toBe(true);
    expect(closed).toEqual(['b']);
  });
});
