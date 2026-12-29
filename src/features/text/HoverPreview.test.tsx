import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { HoverPreview } from './HoverPreview';
import { useDocuments } from '../documents/documentStore';
import { HOVER_DELAY, LEAVE_DELAY } from './linkPreview';

vi.mock('./EmbedPreview', () => ({
  EmbedPreview: ({ target }: { target: { file: string } }) => <div>preview of {target.file}</div>,
}));

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(useDocuments.getState(), 'load').mockResolvedValue(undefined as never);
});
afterEach(() => vi.useRealTimers());

const link = (attrs = 'data-preview-file="Note.md" data-preview-heading=""') => {
  document.body.insertAdjacentHTML('beforeend', `<a id="l" ${attrs}>x</a>`);
  return document.getElementById('l')!;
};

describe('HoverPreview', () => {
  it('shows a preview once the pointer rests on a link, and hides it when the pointer moves', async () => {
    render(<HoverPreview />);
    const a = link();
    fireEvent.mouseMove(a, { clientX: 50, clientY: 50 });
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    await act(async () => {
      vi.advanceTimersByTime(HOVER_DELAY + 10);
    });
    expect(screen.getByRole('tooltip')).toHaveTextContent('preview of Note.md');
    // Staying on the link keeps it; leaving it closes the card after a short grace time.
    fireEvent.mouseMove(a, { clientX: 52, clientY: 52 });
    await act(async () => void vi.advanceTimersByTime(LEAVE_DELAY + 10));
    expect(screen.getByRole('tooltip')).toBeInTheDocument();
    fireEvent.mouseMove(document.body, { clientX: 400, clientY: 400 });
    await act(async () => void vi.advanceTimersByTime(LEAVE_DELAY + 10));
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    a.remove();
  });

  it('opens a preview from a link inside a preview, and closes the inner one first', async () => {
    render(<HoverPreview />);
    const a = link();
    fireEvent.mouseMove(a, { clientX: 50, clientY: 50 });
    await act(async () => void vi.advanceTimersByTime(HOVER_DELAY + 10));
    const outer = screen.getByRole('tooltip');
    outer.insertAdjacentHTML('beforeend', '<a id="inner" data-preview-file="Other.md" data-preview-heading="">y</a>');
    const inner = document.getElementById('inner')!;
    fireEvent.mouseMove(inner, { clientX: 80, clientY: 80 });
    await act(async () => void vi.advanceTimersByTime(HOVER_DELAY + 10));
    expect(screen.getAllByRole('tooltip')).toHaveLength(2);
    // Moving back to the outer card closes only the inner one.
    fireEvent.mouseMove(outer, { clientX: 70, clientY: 70 });
    await act(async () => void vi.advanceTimersByTime(LEAVE_DELAY + 10));
    expect(screen.getAllByRole('tooltip')).toHaveLength(1);
    expect(screen.getByRole('tooltip')).toHaveTextContent('preview of Note.md');
    a.remove();
  });

  it('lets the pointer move onto the card and scroll it, and closes when it leaves the card', async () => {
    render(<HoverPreview />);
    const a = link();
    fireEvent.mouseMove(a, { clientX: 50, clientY: 50 });
    await act(async () => void vi.advanceTimersByTime(HOVER_DELAY + 10));
    const card = screen.getByRole('tooltip');
    fireEvent.mouseMove(document.body, { clientX: 60, clientY: 60 });
    fireEvent.mouseMove(card, { clientX: 70, clientY: 75 });
    fireEvent.scroll(card);
    await act(async () => void vi.advanceTimersByTime(LEAVE_DELAY * 3));
    expect(screen.getByRole('tooltip')).toBeInTheDocument();
    fireEvent.mouseMove(document.body, { clientX: 700, clientY: 500 });
    await act(async () => void vi.advanceTimersByTime(LEAVE_DELAY + 10));
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    a.remove();
  });

  it('shows nothing when the pointer keeps moving or the link has no preview', async () => {
    render(<HoverPreview />);
    const a = link();
    fireEvent.mouseMove(a, { clientX: 10, clientY: 10 });
    await act(async () => void vi.advanceTimersByTime(HOVER_DELAY - 100));
    fireEvent.mouseMove(a, { clientX: 60, clientY: 60 });
    await act(async () => void vi.advanceTimersByTime(HOVER_DELAY - 100));
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    a.remove();
    const plain = link('data-x="1"');
    fireEvent.mouseMove(plain, { clientX: 5, clientY: 5 });
    await act(async () => void vi.advanceTimersByTime(HOVER_DELAY + 10));
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    plain.remove();
  });

  it('stays while its maximised popup is open, and closes after the popup is gone', async () => {
    render(<HoverPreview />);
    const a = link();
    fireEvent.mouseMove(a, { clientX: 50, clientY: 50 });
    await act(async () => void vi.advanceTimersByTime(HOVER_DELAY + 10));
    const card = screen.getByRole('tooltip');
    // The enlarge button opens a popup (a dialog in the body) a moment after the click.
    const enlarge = document.createElement('button');
    enlarge.className = 'embed__enlarge';
    card.append(enlarge);
    fireEvent.click(enlarge);
    const dialog = document.createElement('dialog');
    dialog.className = 'popup';
    await act(async () => void vi.advanceTimersByTime(20));
    dialog.setAttribute('open', '');
    document.body.append(dialog);
    // A link inside the popup gets its own preview, mounted in the popup, and the enlarged card stays.
    dialog.insertAdjacentHTML(
      'beforeend',
      '<a id="inpopup" data-preview-file="Other.md" data-preview-heading="">z</a>',
    );
    fireEvent.mouseMove(document.getElementById('inpopup')!, { clientX: 300, clientY: 300 });
    await act(async () => void vi.advanceTimersByTime(HOVER_DELAY + 10));
    expect(screen.getAllByRole('tooltip')).toHaveLength(2);
    expect(dialog.querySelector('[role="tooltip"]')).toHaveTextContent('preview of Other.md');
    fireEvent.mouseMove(document.body, { clientX: 600, clientY: 500 });
    fireEvent.scroll(document.body);
    fireEvent.keyDown(document.body, { key: 'a' });
    await act(async () => void vi.advanceTimersByTime(LEAVE_DELAY * 3));
    expect(screen.getAllByRole('tooltip').length).toBeGreaterThan(0);
    dialog.remove();
    fireEvent.mouseMove(document.body, { clientX: 620, clientY: 520 });
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    a.remove();
  });

  it('keeps a card open while the pointer is on it, whatever scrolls elsewhere', async () => {
    render(<HoverPreview />);
    const a = link();
    fireEvent.mouseMove(a, { clientX: 50, clientY: 50 });
    await act(async () => {
      vi.advanceTimersByTime(HOVER_DELAY + 10);
    });
    const card = screen.getByRole('tooltip');
    fireEvent.mouseMove(card, { clientX: 60, clientY: 70 });
    fireEvent.scroll(document.body);
    await act(async () => {
      vi.advanceTimersByTime(LEAVE_DELAY + 100);
    });
    expect(screen.getByRole('tooltip')).toBeInTheDocument();
  });
});
