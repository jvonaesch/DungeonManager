import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { listCommands } from '../commands/registry';
import { registerExtension, unregisterExtension } from '../../systems/registry';
import { useWorkspace } from '../workspace/workspaceStore';
import { ExtensionShell, ExtensionToolbarItems, PhoneToolbarWidget } from './ExtensionSlots';
import { openExtensionView } from './extensionUi';
import { Icon } from '../../icons/Icon';
import { extensionIcon } from '../../icons/extensionIcons';

const run = vi.fn();
const ext = {
  id: 'demo',
  name: 'Demo',
  description: '',
  toolbarItems: [{ id: 't', label: 'Demo button', icon: <span>i</span>, view: 'v' }],
  views: [{ id: 'v', title: 'Demo view', component: () => <p>view</p> }],
  shell: [{ id: 's', placement: 'bottom' as const, component: () => <p>demo bar</p> }],
  commands: [
    { id: 'demo.go', title: 'Demo: go', run },
    { id: 'other.go', title: 'Not mine', run },
  ],
};

afterEach(() => {
  unregisterExtension('demo');
  useWorkspace.setState({ api: null });
});

describe('extension UI slots', () => {
  it('shows the toolbar button and the bottom slot while registered', () => {
    render(
      <>
        <ExtensionToolbarItems />
        <ExtensionShell />
      </>,
    );
    expect(screen.queryByText('demo bar')).toBeNull();
    act(() => registerExtension(ext));
    expect(screen.getByRole('button', { name: 'Demo button' })).toBeInTheDocument();
    expect(screen.getByText('demo bar')).toBeInTheDocument();
    act(() => void unregisterExtension('demo'));
    expect(screen.queryByText('demo bar')).toBeNull();
  });

  it('shows the toolbar buttons as a phone widget only while an extension has some, and reports a press', () => {
    const onPick = vi.fn();
    const { container } = render(<PhoneToolbarWidget onPick={onPick} />);
    expect(container.querySelector('.phone-toolbar-widget')).toBeNull();
    act(() => registerExtension(ext));
    fireEvent.click(screen.getByRole('button', { name: 'Demo button' }));
    expect(onPick).toHaveBeenCalledTimes(1);
    act(() => void unregisterExtension('demo'));
    expect(container.querySelector('.phone-toolbar-widget')).toBeNull();
  });

  it('registers only its own commands and removes them again', () => {
    registerExtension(ext);
    expect(listCommands().map((c) => c.id)).toContain('demo.go');
    expect(listCommands().map((c) => c.id)).not.toContain('other.go');
    unregisterExtension('demo');
    expect(listCommands().map((c) => c.id)).not.toContain('demo.go');
  });

  it('opens a view as a tab once and refocuses it', () => {
    const setActive = vi.fn();
    const panels: { id: string; api: { setActive: () => void } }[] = [];
    const api = {
      panels,
      activeGroup: { id: 'g' },
      addPanel: vi.fn((o: { id: string }) => panels.push({ id: o.id, api: { setActive } })),
    };
    useWorkspace.setState({ api: api as never });
    registerExtension(ext);
    expect(openExtensionView('demo', 'v')).toBe(true);
    expect(api.addPanel).toHaveBeenCalledWith(
      expect.objectContaining({ component: 'extensionView', title: 'Demo view' }),
    );
    openExtensionView('demo', 'v');
    expect(api.addPanel).toHaveBeenCalledTimes(1);
    expect(setActive).toHaveBeenCalled();
    expect(openExtensionView('demo', 'nope')).toBe(false);
  });
});

describe('extension icons', () => {
  const withIcons = {
    ...ext,
    icons: { note: <path data-testid="note-path" d="M9 18V5l10-2v13" />, 'bad name!': <path /> },
    toolbarItems: [{ id: 't', label: 'Demo button', icon: 'demo.note', view: 'v' }],
  };

  it('draws them by `<extension id>.<name>` while the extension is registered, also in toolbar buttons', () => {
    registerExtension(withIcons);
    expect(extensionIcon('demo.note')).toBeTruthy();
    expect(extensionIcon('demo.bad name!')).toBeUndefined();
    render(<ExtensionToolbarItems />);
    expect(
      screen.getByRole('button', { name: 'Demo button' }).querySelector('[data-testid="note-path"]'),
    ).not.toBeNull();
    act(() => void unregisterExtension('demo'));
    expect(extensionIcon('demo.note')).toBeUndefined();
  });

  it('draws an empty icon for an unknown name', () => {
    const { container } = render(<Icon name="demo.missing" />);
    expect(container.querySelector('svg')?.childElementCount).toBe(0);
  });
});

describe('shell height', () => {
  it('publishes the strip height for the phone buttons and removes it again', () => {
    class FakeObserver {
      observe() {}
      disconnect() {}
    }
    vi.stubGlobal('ResizeObserver', FakeObserver);
    try {
      render(<ExtensionShell />);
      act(() => registerExtension(ext));
      expect(document.documentElement.style.getPropertyValue('--extension-shell-height')).toBe('0px');
      act(() => void unregisterExtension('demo'));
      expect(document.documentElement.style.getPropertyValue('--extension-shell-height')).toBe('');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
