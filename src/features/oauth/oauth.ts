import { Capacitor, registerPlugin } from '@capacitor/core';

/**
 * Browser capabilities for extensions that log in to an online service (OAuth), wherever the app runs. Providers often
 * accept only https redirect addresses and `127.0.0.1`, which the app's own address is not in the desktop app
 * (`app://…`) or the Android app (`https://localhost`). So there:
 * - **Desktop**: the system browser opens the login page and the provider sends it back to a short-lived loopback
 *   listener of the app (`desktop/oauthLoopback.cjs`, `http://127.0.0.1:43189/callback`, another port when busy).
 * - **Android**: the system browser opens the login page, the provider sends it to a page of the web app on GitHub Pages
 *   (`public/oauth-callback.html`), which passes the answer to the app through its deep link
 *   (`io.github.jvonaesch.dungeonmanager://oauth`, `OAuthPlugin.java`).
 * - **Web**: no help is needed: the page itself is an https address (or 127.0.0.1 while developing), so the extension
 *   redirects the page and finishes the login when it is opened again (`beginOAuth` answers null).
 * See docs/concepts/OAuth Login.md
 */
export const ANDROID_REDIRECT = 'https://jvonaesch.github.io/DungeonManager/oauth-callback.html';
export const DESKTOP_REDIRECT = 'http://127.0.0.1:43189/callback';
export const ANDROID_SCHEME = 'io.github.jvonaesch.dungeonmanager';

export interface OAuthSession {
  /** The address the provider sends the user back to; the one to register and to give the token request. */
  redirectUri: string;
  /** The query parameters of the answer (`code`, `state`, `error`); rejects when cancelled or after a timeout. */
  result: Promise<URLSearchParams>;
  cancel(): void;
}

interface DesktopOAuth {
  begin(): Promise<string>;
  open(url: string): Promise<void>;
  wait(): Promise<string>;
  cancel(): Promise<void>;
}

interface AndroidOAuth {
  open(options: { url: string }): Promise<void>;
  addListener(
    event: 'oauth',
    listener: (data: { url: string }) => void,
  ): Promise<{ remove: () => Promise<void> }> | { remove: () => Promise<void> };
}

const desktop = (): DesktopOAuth | undefined =>
  (globalThis as unknown as { dungeonManagerDesktop?: { oauth?: DesktopOAuth } }).dungeonManagerDesktop?.oauth;

const isAndroid = () => Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';

/** Where the app runs: the desktop app, the Android app, or a browser (web build, PWA). */
export type HostPlatform = 'desktop' | 'android' | 'web';

/**
 * Where the app runs, for extensions that depend on it (for example whether the page can play DRM-protected audio,
 * which a browser can and the desktop and Android apps cannot). Extensions use this instead of looking for the app's
 * own globals.
 */
export function hostPlatform(): HostPlatform {
  if (desktop()) return 'desktop';
  return isAndroid() ? 'android' : 'web';
}

/** The redirect address of this platform when it is a fixed one (desktop, Android), else null: the page's own address. */
export function oauthRedirectUri(): string | null {
  if (desktop()) return DESKTOP_REDIRECT;
  return isAndroid() ? ANDROID_REDIRECT : null;
}

/** The query parameters of a deep link like `io.github.jvonaesch.dungeonmanager://oauth?code=…`. */
export function paramsOfLink(url: string): URLSearchParams {
  const i = url.indexOf('?');
  return new URLSearchParams(i < 0 ? '' : url.slice(i + 1).replace(/#.*$/, ''));
}

/**
 * Starts a login outside the page: `buildUrl` gets the redirect address and returns the provider's login address (the
 * extension builds it: client ID, PKCE, `state`, scopes), which is opened in the system browser. The app knows nothing
 * about the provider. Returns null where the page can do it itself (the web build).
 */
export async function beginOAuth(
  buildUrl: (redirectUri: string) => string | Promise<string>,
  android: AndroidOAuth = registerPlugin<AndroidOAuth>('OAuth'),
): Promise<OAuthSession | null> {
  const d = desktop();
  if (d) {
    const redirectUri = await d.begin();
    const result = d.wait().then((query) => new URLSearchParams(query));
    result.catch(() => {});
    await d.open(await buildUrl(redirectUri));
    return { redirectUri, result, cancel: () => void d.cancel() };
  }
  if (isAndroid()) {
    let remove: (() => Promise<void>) | undefined;
    let fail: (e: Error) => void = () => {};
    const result = new Promise<URLSearchParams>((resolve, reject) => {
      fail = reject;
      void Promise.resolve(android.addListener('oauth', ({ url }) => resolve(paramsOfLink(url)))).then(
        (handle) => (remove = handle.remove),
      );
    });
    const cleanup = () => void remove?.();
    result.then(cleanup, cleanup);
    result.catch(() => {});
    await android.open({ url: await buildUrl(ANDROID_REDIRECT) });
    return {
      redirectUri: ANDROID_REDIRECT,
      result,
      cancel: () => fail(new Error('The login was cancelled.')),
    };
  }
  return null;
}
