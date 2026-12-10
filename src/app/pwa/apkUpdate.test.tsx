import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
// The Capacitor plugin proxy has no real methods in tests: replace it with a plain object to spy on.
vi.mock('@capacitor/core', () => ({
  registerPlugin: () => ({
    getInfo: async () => ({ versionName: '0.0.0', canInstall: true }),
    download: async () => undefined,
    install: async () => ({ started: true }),
    addListener: async () => ({ remove: async () => undefined }),
  }),
}));

import { AppUpdate, LIMITS, checkApkUpdate, findApkRelease, useApkUpdate, withTimeout } from './apkUpdate';
import { ApkUpdateNotice } from './ApkUpdateNotice';

const initial = useApkUpdate.getState();
afterEach(() => {
  useApkUpdate.setState(initial, true);
  localStorage.clear();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const release = (tag: string, extra: object = {}) => ({
  tag_name: tag,
  draft: false,
  html_url: `https://gh/${tag}`,
  assets: [
    {
      name: `DungeonManager-${tag.slice(1)}-android.apk`,
      browser_download_url: `https://dl/${tag}.apk`,
      size: 9,
      digest: `sha256:${'d'.repeat(64)}`,
    },
  ],
  ...extra,
});

describe('findApkRelease', () => {
  it('picks the newest release with an APK that is newer than the app', () => {
    const found = findApkRelease(
      [release('v0.4.0', { draft: true }), release('v0.3.1-alpha'), release('v0.3.0'), release('v0.2.0')],
      '0.2.3-alpha',
    );
    expect(found).toEqual({
      version: '0.3.1-alpha',
      url: 'https://dl/v0.3.1-alpha.apk',
      sha256: 'd'.repeat(64),
      size: 9,
      notesUrl: 'https://gh/v0.3.1-alpha',
    });
  });

  it('finds nothing when the app is up to date or the answer is unexpected', () => {
    expect(findApkRelease([release('v0.2.3-alpha')], '0.2.3-alpha')).toBeNull();
    expect(findApkRelease([release('v0.3.0', { assets: [] })], '0.2.0')).toBeNull();
    expect(findApkRelease({ message: 'API rate limit exceeded' }, '0.1.0')).toBeNull();
  });
});

describe('checkApkUpdate', () => {
  const answer = (body: unknown) => vi.fn(async () => new Response(JSON.stringify(body), { status: 200 }));

  it('offers a newer release, unless it was skipped', async () => {
    vi.spyOn(AppUpdate, 'getInfo').mockResolvedValue({ versionName: '0.2.0', canInstall: true });
    await checkApkUpdate(answer([release('v0.3.0')]) as unknown as typeof fetch);
    expect(useApkUpdate.getState().status).toBe('available');

    useApkUpdate.getState().skip();
    expect(localStorage.length).toBe(1);
    await checkApkUpdate(answer([release('v0.3.0')]) as unknown as typeof fetch);
    expect(useApkUpdate.getState().status).toBe('idle');
  });
});

describe('ApkUpdateNotice', () => {
  it('downloads and opens the installer, or asks for the install permission', async () => {
    const download = vi.spyOn(AppUpdate, 'download').mockResolvedValue();
    vi.spyOn(AppUpdate, 'addListener').mockResolvedValue({ remove: async () => undefined });
    const install = vi.spyOn(AppUpdate, 'install').mockResolvedValue({ started: false });
    useApkUpdate.setState({ status: 'available', release: findApkRelease([release('v0.3.0')], '0.2.0') });
    render(<ApkUpdateNotice />);
    expect(screen.getByRole('status')).toHaveTextContent('Dungeon Manager 0.3.0 is available.');
    fireEvent.click(screen.getByRole('button', { name: 'Update' }));
    await screen.findByText(/Install unknown apps/);
    expect(download).toHaveBeenCalledWith({ url: 'https://dl/v0.3.0.apk', sha256: 'd'.repeat(64) });
    expect(install).toHaveBeenCalled();
  });
});

describe('time limits', () => {
  type Listener = (event: never) => void;
  const listeners: Record<string, Listener> = {};
  const captureListeners = () =>
    vi.spyOn(AppUpdate, 'addListener').mockImplementation(async (event: string, listener: Listener) => {
      listeners[event] = listener;
      return { remove: async () => undefined };
    });
  const offer = () =>
    useApkUpdate.setState({ status: 'available', release: findApkRelease([release('v0.3.0')], '0.2.0') });

  it('withTimeout rejects a promise that never settles', async () => {
    vi.useFakeTimers();
    const pending = withTimeout(new Promise(() => undefined), 1000, 'too slow');
    vi.advanceTimersByTime(1000);
    await expect(pending).rejects.toThrow('too slow');
  });

  it('reports a stalled download instead of spinning', async () => {
    vi.useFakeTimers();
    captureListeners();
    vi.spyOn(AppUpdate, 'download').mockReturnValue(new Promise(() => undefined));
    offer();
    const done = useApkUpdate.getState().update();
    await vi.advanceTimersByTimeAsync(LIMITS.stallMs + 10);
    await done;
    expect(useApkUpdate.getState()).toMatchObject({ status: 'error', error: expect.stringContaining('stalled') });
  });

  it("shows Android's install failure, and an error when Android never answers", async () => {
    vi.useFakeTimers();
    captureListeners();
    vi.spyOn(AppUpdate, 'download').mockResolvedValue();
    vi.spyOn(AppUpdate, 'install').mockResolvedValue({ started: true });
    offer();
    await useApkUpdate.getState().update();
    expect(useApkUpdate.getState().status).toBe('installing');
    (listeners.installStatus as (e: object) => void)({ status: 'failure', message: 'signed with a different key' });
    expect(useApkUpdate.getState().error).toContain('signed with a different key');

    await useApkUpdate.getState().install();
    await vi.advanceTimersByTimeAsync(LIMITS.installStatusMs + 10);
    expect(useApkUpdate.getState()).toMatchObject({
      status: 'error',
      error: expect.stringContaining('did not answer'),
    });
  });

  it('waits for the confirmation dialog without a time limit', async () => {
    vi.useFakeTimers();
    captureListeners();
    vi.spyOn(AppUpdate, 'install').mockResolvedValue({ started: true });
    offer();
    await useApkUpdate.getState().install();
    (listeners.installStatus as (e: object) => void)({ status: 'confirm' });
    await vi.advanceTimersByTimeAsync(LIMITS.installStatusMs * 3);
    expect(useApkUpdate.getState().status).toBe('confirm');
  });
});
