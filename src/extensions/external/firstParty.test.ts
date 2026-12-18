import { describe, expect, it } from 'vitest';
import { checkDownloaded, FIRST_PARTY, latestRelease, offer } from './firstParty';

const asset = (version: string) => ({
  name: `draw-steel-${version}.dmext`,
  browser_download_url: `https://github.com/x/y/releases/download/v${version}/draw-steel-${version}.dmext`,
});

describe('first-party releases', () => {
  it('picks the newest release with a .dmext file, skipping drafts', () => {
    const releases = [
      { tag_name: 'v0.2.0', draft: true, assets: [asset('0.2.0')] },
      { tag_name: 'v0.1.0-alpha', html_url: 'notes', assets: [asset('0.1.0-alpha')] },
      { tag_name: 'v0.1.1', assets: [{ name: 'README.md', browser_download_url: 'x' }] },
      { tag_name: 'v0.0.9', assets: [asset('0.0.9')] },
    ];
    expect(latestRelease(releases)).toEqual({
      version: '0.1.0-alpha',
      downloadUrl: asset('0.1.0-alpha').browser_download_url,
      notesUrl: 'notes',
    });
    expect(latestRelease({ message: 'rate limited' })).toBeNull();
  });

  it('offers a download, an update or nothing', () => {
    const latest = { version: '0.2.0', downloadUrl: '', notesUrl: '' };
    expect(offer(undefined, latest)).toBe('download');
    expect(offer('0.1.0', latest)).toBe('update');
    expect(offer('0.2.0', latest)).toBeNull();
    expect(offer('0.3.0', latest)).toBeNull();
    expect(offer(undefined, null)).toBeNull();
  });

  it('only accepts the package of the extension it downloaded', () => {
    const pkg = (id: string) =>
      JSON.stringify({ format: 'dungeon-manager-extension', apiVersion: 1, id, name: 'X', version: '1', script: 'x' });
    const drawSteel = FIRST_PARTY.find((e) => e.id === 'drawsteel')!;
    expect(checkDownloaded(pkg('drawsteel'), drawSteel).ok).toBe(true);
    expect(checkDownloaded(pkg('other'), drawSteel)).toEqual({
      ok: false,
      error: 'The download is “other”, not the Draw Steel extension.',
    });
  });
});
