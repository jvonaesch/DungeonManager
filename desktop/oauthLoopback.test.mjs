import { describe, expect, it } from 'vitest';
import { startLoopback } from './oauthLoopback.cjs';

describe('oauthLoopback', () => {
  it('hands the query of /callback to the app and closes', async () => {
    const { redirectUri, result } = await startLoopback({ port: 0 });
    expect(redirectUri).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/callback$/);
    const res = await fetch(`${redirectUri}?code=abc&state=xyz`);
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('close this tab');
    expect(new URLSearchParams(await result).get('code')).toBe('abc');
  });

  it('ignores other paths and can be cancelled', async () => {
    const { redirectUri, result, close } = await startLoopback({ port: 0 });
    expect((await fetch(redirectUri.replace('/callback', '/other'))).status).toBe(404);
    close();
    await expect(result).rejects.toThrow(/cancelled/);
  });

  it('falls back to a free port when the preferred one is taken', async () => {
    const first = await startLoopback({ port: 0 });
    const port = Number(new URL(first.redirectUri).port);
    const second = await startLoopback({ port });
    expect(new URL(second.redirectUri).port).not.toBe(String(port));
    first.close();
    second.close();
  });
});
