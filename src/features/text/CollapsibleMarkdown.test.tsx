import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CollapsibleMarkdown, firstLine, isLongDescription, isOneLiner } from './CollapsibleMarkdown';

describe('long descriptions', () => {
  it('tells one short line from anything longer', () => {
    expect(isOneLiner('A short line')).toBe(true);
    expect(isOneLiner('')).toBe(false);
    expect(isLongDescription('one\ntwo')).toBe(true);
    expect(isLongDescription('x'.repeat(200))).toBe(true);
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
