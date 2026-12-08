import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { usePwa, type InstallPromptEvent } from './pwaStore';
import { PwaNotice } from './PwaNotice';
import { InstallButton } from './InstallButton';

const initial = usePwa.getState();
afterEach(() => {
  usePwa.setState(initial, true);
  vi.useRealTimers();
});

function installEvent(outcome: 'accepted' | 'dismissed'): InstallPromptEvent {
  return Object.assign(new Event('beforeinstallprompt'), {
    prompt: vi.fn(async () => undefined),
    userChoice: Promise.resolve({ outcome }),
  });
}

describe('PWA notice', () => {
  it('offers a reload when an update is waiting', () => {
    const applyUpdate = vi.fn(async () => undefined);
    usePwa.setState({ needRefresh: true, applyUpdate });
    render(<PwaNotice />);
    expect(screen.getByRole('status')).toHaveTextContent('A new version of Dungeon Manager is available.');
    fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
    expect(applyUpdate).toHaveBeenCalled();
  });

  it('hides the "ready offline" notice by itself', () => {
    vi.useFakeTimers();
    usePwa.setState({ offlineReady: true });
    render(<PwaNotice />);
    expect(screen.getByRole('status')).toHaveTextContent('Ready to work offline.');
    act(() => vi.advanceTimersByTime(7000));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});

describe('install button', () => {
  it('only shows while the browser offers installing, and uses the prompt once', async () => {
    const { rerender } = render(<InstallButton variant="settings" />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    const event = installEvent('accepted');
    act(() => usePwa.setState({ installEvent: event }));
    rerender(<InstallButton variant="settings" />);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Install app' })));
    expect(event.prompt).toHaveBeenCalled();
    expect(usePwa.getState().installEvent).toBeNull();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
