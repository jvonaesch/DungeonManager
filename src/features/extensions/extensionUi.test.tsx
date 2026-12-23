import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { listCommands } from '../commands/registry';
import { registerExtension, unregisterExtension } from '../../systems/registry';
import { useWorkspace } from '../workspace/workspaceStore';
import { ExtensionShell, ExtensionToolbarItems, PhoneToolbarWidget } from './ExtensionSlots';
import { openExtensionView } from './extensionUi';
import { recallPhoneView } from './phoneView';
import { useUi } from '../../app/uiStore';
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

  const fakeApi = () => {
    const setActive = vi.fn();
    const panels: {
      id: string;
      view: { contentComponent: string };
      params: unknown;
      api: { setActive: () => void };
    }[] = [];
    const api = {
      panels,
      activeGroup: { id: 'g' },
      addPanel: vi.fn((o: { id: string; component: string; params: unknown }) =>
        panels.push({ id: o.id, view: { contentComponent: o.component }, params: o.params, api: { setActive } }),
      ),
    };
    useWorkspace.setState({ api: api as never });
    return { api, setActive };
  };

  it('opens a view as a tab once and refocuses it', () => {
    const { api, setActive } = fakeApi();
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

  it('opens one more tab of an open view to the right with newWindow, and the toolbar button does so with Ctrl+Shift', () => {
    const { api } = fakeApi();
    registerExtension(ext);
    render(<ExtensionToolbarItems />);
    const button = screen.getByRole('button', { name: 'Demo button' });
    fireEvent.click(button);
    expect(api.addPanel).toHaveBeenCalledTimes(1);
    fireEvent.click(button, { ctrlKey: true, shiftKey: true });
    expect(api.addPanel).toHaveBeenCalledTimes(2);
    expect(api.addPanel.mock.calls[1][0]).toMatchObject({ position: { direction: 'right' } });
    expect(api.addPanel.mock.calls[1][0].id).not.toBe(api.addPanel.mock.calls[0][0].id);
    expect(openExtensionView('demo', 'v', { newWindow: true })).toBe(true);
    expect(api.addPanel).toHaveBeenCalledTimes(3);
  });

  it('on the phone shows the view as the only tab and remembers it', () => {
    const { api } = fakeApi();
    const keepActiveTab = vi.fn();
    useWorkspace.setState({ keepActiveTab });
    useUi.setState({ phone: true });
    registerExtension(ext);
    localStorage.removeItem('dm-phone-view');
    openExtensionView('demo', 'v', { newWindow: true });
    openExtensionView('demo', 'v', { newWindow: true }); // still one tab on the phone
    expect(api.addPanel).toHaveBeenCalledTimes(1);
    expect(keepActiveTab).toHaveBeenCalled();
    expect(recallPhoneView()).toEqual({ extensionId: 'demo', viewId: 'v', title: 'Demo view' });
    useUi.setState({ phone: false });
    localStorage.removeItem('dm-phone-view');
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
