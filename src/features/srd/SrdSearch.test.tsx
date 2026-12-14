import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { SrdSearch } from './SrdSearch';
import { clearSrdCache } from './srdApi';
import { useSrdPrefs } from './srdPrefs';

/** Pretends the screen is a touch screen (or not) for matchMedia. */
function stubTouch(touch: boolean) {
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: touch && q === '(pointer: coarse)', media: q }));
}

beforeEach(() => {
  localStorage.clear();
  clearSrdCache();
  useSrdPrefs.setState({ source: '2014' });
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify({ results: [] }))),
  );
});

afterEach(() => vi.unstubAllGlobals());

describe('SrdSearch text field', () => {
  it('keeps what is typed, one letter at a time, and stays focused', () => {
    stubTouch(true);
    render(<SrdSearch kind="equipment" actions={() => null} />);
    const box = screen.getByRole('searchbox', { name: 'Search the SRD' });
    box.focus();
    for (const text of ['t', 'to', 'tor']) fireEvent.change(box, { target: { value: text } });
    expect(screen.getByRole('searchbox', { name: 'Search the SRD' })).toBe(box);
    expect(box).toHaveValue('tor');
    expect(box).toHaveFocus();
  });

  it('focuses the field after mounting with a mouse, but not on a touch screen (no keyboard over the results)', async () => {
    stubTouch(false);
    const { unmount } = render(<SrdSearch kind="equipment" actions={() => null} />);
    await waitFor(() => expect(screen.getByRole('searchbox', { name: 'Search the SRD' })).toHaveFocus());
    unmount();

    stubTouch(true);
    render(<SrdSearch kind="equipment" actions={() => null} />);
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.getByRole('searchbox', { name: 'Search the SRD' })).not.toHaveFocus();
  });
});
