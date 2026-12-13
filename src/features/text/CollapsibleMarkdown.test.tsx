import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CollapsibleMarkdown, firstLine, isMultiLine } from './CollapsibleMarkdown';

describe('long descriptions', () => {
  afterEach(() => vi.restoreAllMocks());

  /** jsdom has no layout: fake a block that is `height` px tall with a 20 px line height. */
  const layout = (height: number) => {
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ height } as DOMRect);
    const real = window.getComputedStyle.bind(window);
    vi.spyOn(window, 'getComputedStyle').mockImplementation((el, pseudo) => {
      const style = real(el, pseudo);
      return new Proxy(style, {
        get: (target, key) => {
          if (key === 'lineHeight') return '20px';
          const value = Reflect.get(target, key) as unknown;
          return typeof value === 'function' ? (value as () => unknown).bind(target) : value;
        },
      });
    });
  };

  it('tells a text of several lines from a single line', () => {
    expect(isMultiLine('one\ntwo')).toBe(true);
    expect(isMultiLine('  one line  ')).toBe(false);
  });

  it('shows a line that renders on one line whole, however many characters it has', () => {
    layout(20);
    render(<CollapsibleMarkdown label="Rope notes" value={'x'.repeat(300)} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('folds a single line that wraps in its card, and keeps the whole text for expanding', () => {
    layout(60);
    render(<CollapsibleMarkdown label="Rope notes" value="A line that is too long for the card" />);
    const button = screen.getByRole('button', { name: 'Expand Rope notes' });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(button);
    expect(screen.getByRole('button', { name: 'Collapse Rope notes' })).toBeInTheDocument();
  });

  it('shows a short line whole, without an expand button', () => {
    render(<CollapsibleMarkdown label="Rope notes" value="50 feet" />);
    expect(screen.getByText('50 feet')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('folds a long description behind an expand button that toggles', () => {
    render(<CollapsibleMarkdown label="Rope notes" value={'**Bold**\n\n- one\n- two'} />);
    const button = screen.getByRole('button', { name: 'Expand Rope notes' });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    // Folded: one row with the first line as plain words.
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
    expect(screen.getByText('Bold').tagName).toBe('SPAN');
    fireEvent.click(button);
    expect(screen.getByRole('button', { name: 'Collapse Rope notes' })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Bold').tagName).toBe('STRONG');
    expect(screen.getByRole('list')).toBeInTheDocument();
  });

  it('renders a table once expanded', () => {
    render(<CollapsibleMarkdown label="Bag notes" value={'| Item | Qty |\n| --- | --- |\n| Rope | 1 |'} />);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Expand Bag notes' }));
    expect(screen.getByRole('table')).toBeInTheDocument();
  });

  it('reduces markdown to plain words for the folded row', () => {
    expect(firstLine('## **Strong** rope\n\n- hemp')).toBe('Strong rope');
    expect(firstLine('| a | b |\n| - | - |')).toBe('a b');
  });
});
