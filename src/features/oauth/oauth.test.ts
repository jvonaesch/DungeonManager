import { afterEach, describe, expect, it, vi } from 'vitest';

const platform = vi.hoisted(() => ({ native: false, name: 'web' }));
vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => platform.native, getPlatform: () => platform.name },
  registerPlugin: () => ({}),
}));

import { ANDROID_REDIRECT, beginOAuth, DESKTOP_REDIRECT, hostPlatform, oauthRedirectUri, paramsOfLink } from './oauth';

const g = globalThis as unknown as { dungeonManagerDesktop?: unknown };

afterEach(() => {
  delete g.dungeonManagerDesktop;
  platform.native = false;
  platform.name = 'web';
});

describe('oauth', () => {
  it('tells where the app runs', () => {
    expect(hostPlatform()).toBe('web');
    g.dungeonManagerDesktop = { oauth: {} };
    expect(hostPlatform()).toBe('desktop');
    delete g.dungeonManagerDesktop;
    platform.native = true;
    platform.name = 'android';
    expect(hostPlatform()).toBe('android');
    platform.name = 'ios';
    expect(hostPlatform()).toBe('web');
  });

  it('does nothing on the web: the page redirects itself', async () => {
    expect(oauthRedirectUri()).toBeNull();
    expect(await beginOAuth(() => 'x')).toBeNull();
  });

  it('reads the parameters of a deep link', () => {
    const p = paramsOfLink('io.github.jvonaesch.dungeonmanager://oauth?code=a%20b&state=s#x');
    expect(p.get('code')).toBe('a b');
    expect(p.get('state')).toBe('s');
    expect(paramsOfLink('io.github.jvonaesch.dungeonmanager://oauth').get('code')).toBeNull();
  });

  it('desktop: loopback address, opens the login page, waits for the answer', async () => {
    const open = vi.fn(async () => {});
    g.dungeonManagerDesktop = {
      oauth: {
        begin: async () => 'http://127.0.0.1:5/callback',
        open,
        wait: async () => 'code=c&state=s',
        cancel: vi.fn(),
      },
    };
    expect(oauthRedirectUri()).toBe(DESKTOP_REDIRECT);
    const session = await beginOAuth((r) => `https://login.example/?redirect_uri=${encodeURIComponent(r)}`);
    expect(session?.redirectUri).toBe('http://127.0.0.1:5/callback');
    expect(open).toHaveBeenCalledWith('https://login.example/?redirect_uri=http%3A%2F%2F127.0.0.1%3A5%2Fcallback');
    expect((await session!.result).get('code')).toBe('c');
  });

  it('android: opens the login page and resolves with the deep link', async () => {
    platform.native = true;
    platform.name = 'android';
    let listener: (d: { url: string }) => void = () => {};
    const remove = vi.fn(async () => {});
    const open = vi.fn(async () => {});
    const plugin = {
      open,
      addListener: (_e: 'oauth', l: (d: { url: string }) => void) => {
        listener = l;
        return { remove };
      },
    };
    expect(oauthRedirectUri()).toBe(ANDROID_REDIRECT);
    const session = await beginOAuth((r) => `https://login.example/?r=${r}`, plugin);
    expect(open).toHaveBeenCalledWith({ url: `https://login.example/?r=${ANDROID_REDIRECT}` });
    listener({ url: 'io.github.jvonaesch.dungeonmanager://oauth?code=zz' });
    expect((await session!.result).get('code')).toBe('zz');
    await Promise.resolve();
    expect(remove).toHaveBeenCalled();
  });

  it('android: cancel rejects the result', async () => {
    platform.native = true;
    platform.name = 'android';
    const plugin = { open: async () => {}, addListener: () => ({ remove: async () => {} }) };
    const session = await beginOAuth(() => 'https://x', plugin);
    session!.cancel();
    await expect(session!.result).rejects.toThrow(/cancelled/);
  });
});
