import { describe, expect, it } from 'vitest';
import type { MenuEntry } from '../../app/menu/menuStore';
import { layoutLinkMenu } from './linkMenuLayout';

const e = (label: string): MenuEntry => ({ label, onSelect: () => undefined });
const labels = (m: MenuEntry[]) => m.map((x) => (x === 'separator' ? '-' : x.label));
const sub = (m: MenuEntry[], label: string) => {
  const found = m.find((x) => x !== 'separator' && x.label === label);
  return found && found !== 'separator' && 'submenu' in found ? labels(found.submenu) : null;
};

describe('layoutLinkMenu', () => {
  it('puts the file link first, then the library link, then make file', () => {
    const parts = {
      fileLinks: [e('file')],
      sameName: [e('same')],
      pick: e('pick'),
      makeFile: [e('make')],
      saves: [e('save')],
    };
    const menu = layoutLinkMenu(parts);
    expect(labels(menu)).toEqual(['file', 'File', 'Library']);
    expect(sub(menu, 'File')).toEqual(['make']);
    expect(sub(menu, 'Library')).toEqual(['same', 'pick', '-', 'save']);
    expect(labels(layoutLinkMenu({ ...parts, fileLinks: [] }))[0]).toBe('same');
    expect(labels(layoutLinkMenu({ pick: e('pick'), makeFile: [e('make')] }))[0]).toBe('make');
    // Nothing else to offer: picking a library entry comes first.
    expect(labels(layoutLinkMenu({ pick: e('pick'), saves: [e('save')] }))).toEqual(['pick', 'Library']);
  });

  it('shows the link submenu of a linked entry on top and leaves empty submenus out', () => {
    const menu = layoutLinkMenu({
      linked: [{ label: 'Linked to', submenu: [] }],
      makeFile: [e('make')],
      saves: [e('save')],
      pick: e('pick'),
    });
    // The library options of a linked entry sit in its own link submenu.
    expect(labels(menu)).toEqual(['Linked to', 'File']);
    expect(sub(menu, 'Linked to')).toEqual(['save']);
    expect(labels(layoutLinkMenu({ linked: [{ label: 'Linked to', submenu: [] }] }))).toEqual(['Linked to']);
  });
});
