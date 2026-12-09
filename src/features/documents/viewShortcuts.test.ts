import { describe, expect, it, vi } from 'vitest';
import { runViewShortcut, viewShortcutOf, withShortcut } from './viewShortcuts';

const key = (k: string, mods: Partial<KeyboardEvent> = {}) => ({
  key: k,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  shiftKey: false,
  ...mods,
});

describe('view shortcuts', () => {
  it('maps N, P, Shift+S and Shift+L and ignores other combinations', () => {
    expect(viewShortcutOf(key('n'))).toBe('next-turn');
    expect(viewShortcutOf(key('P'))).toBe('previous-turn');
    expect(viewShortcutOf(key('S', { shiftKey: true }))).toBe('short-rest');
    expect(viewShortcutOf(key('L', { shiftKey: true }))).toBe('long-rest');
    expect(viewShortcutOf(key('s'))).toBeNull();
    expect(viewShortcutOf(key('n', { ctrlKey: true }))).toBeNull();
    expect(viewShortcutOf(key('n', { shiftKey: true }))).toBeNull();
    expect(withShortcut('Next turn', 'next-turn')).toBe('Next turn (N)');
  });

  it('clicks the enabled button of the shortcut inside the tile', () => {
    const root = document.createElement('div');
    const onClick = vi.fn();
    const button = document.createElement('button');
    button.dataset.shortcut = 'next-turn';
    button.addEventListener('click', onClick);
    root.append(button);
    expect(runViewShortcut(root, 'next-turn')).toBe(true);
    expect(onClick).toHaveBeenCalledTimes(1);
    button.disabled = true;
    expect(runViewShortcut(root, 'next-turn')).toBe(false);
    expect(runViewShortcut(root, 'long-rest')).toBe(false);
    expect(runViewShortcut(null, 'next-turn')).toBe(false);
  });
});
