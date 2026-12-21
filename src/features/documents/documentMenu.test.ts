import { afterEach, describe, expect, it } from 'vitest';
import type { MouseEvent } from 'react';
import { useMenuStore } from '../../app/menu/menuStore';
import { usePalette } from '../commands/paletteStore';
import { documentMenuEntries, openDocumentMenu } from './documentMenu';

function contextMenu(target: Element, prevented = false) {
  let defaultPrevented = prevented;
  const e = {
    target,
    clientX: 10,
    clientY: 20,
    get defaultPrevented() {
      return defaultPrevented;
    },
    preventDefault: () => {
      defaultPrevented = true;
    },
  } as unknown as MouseEvent;
  openDocumentMenu(e);
  return e;
}

afterEach(() => {
  useMenuStore.setState({ open: null });
  usePalette.getState().setOpen(false);
});

describe('document menu', () => {
  it('opens with the command palette and backlinks entries', () => {
    const e = contextMenu(document.createElement('div'));
    expect(e.defaultPrevented).toBe(true);
    expect(useMenuStore.getState().open?.items.map((m) => (m === 'separator' ? '' : m.label))).toEqual([
      'Command palette (Ctrl+P)',
      'Show backlinks',
    ]);
  });

  it('leaves menus that an inner element opened and the menu of text fields alone', () => {
    contextMenu(document.createElement('div'), true);
    contextMenu(document.createElement('input'));
    const editor = document.createElement('div');
    editor.setAttribute('contenteditable', 'true');
    const line = editor.appendChild(document.createElement('span'));
    contextMenu(line);
    expect(useMenuStore.getState().open).toBeNull();
  });

  it('opens the command palette', () => {
    const [palette] = documentMenuEntries();
    if (palette !== 'separator' && 'onSelect' in palette) palette.onSelect();
    expect(usePalette.getState().open).toBe(true);
  });
});
