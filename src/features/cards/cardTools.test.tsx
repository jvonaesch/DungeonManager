import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { CardEnlargeTool, CardLinkTool, CardOptionsTool } from './cardTools';
import { CARD_TOOLS } from './cardToolsConfig';

describe('card tools', () => {
  it('gives every card with a library the same tools, and the others only what they use', () => {
    for (const kind of ['feature', 'item', 'spell', 'table'] as const)
      expect(CARD_TOOLS[kind]).toEqual(CARD_TOOLS.feature);
    expect(CARD_TOOLS.stat.library).toBe(false);
    expect(CARD_TOOLS.picture.link).toBe(false);
  });

  it('shows the options of cards that can be changed, and the link of linked cards that have a library', () => {
    const { rerender } = render(<CardOptionsTool kind="table" name="Loot" live={false} items={() => []} />);
    expect(screen.queryByRole('button', { name: 'Loot actions' })).toBeNull();
    rerender(<CardOptionsTool kind="table" name="Loot" live items={() => []} />);
    expect(screen.getByRole('button', { name: 'Loot actions' })).toBeInTheDocument();
    rerender(<CardEnlargeTool kind="table" name="Loot" onEnlarge={() => {}} />);
    expect(screen.getByRole('button', { name: 'Enlarge Loot' })).toBeInTheDocument();
    rerender(<CardLinkTool kind="stat" link={{ library: 'Loot' }} />);
    expect(screen.queryByRole('button')).toBeNull();
    rerender(<CardLinkTool kind="table" link={{ library: 'Loot' }} />);
    expect(screen.getByRole('button')).toBeInTheDocument();
  });

  it('replaces the options button by a confirm tick while the card is edited', () => {
    let done = 0;
    render(<CardOptionsTool kind="table" name="Loot" live items={() => []} onDone={() => done++} />);
    expect(screen.queryByRole('button', { name: 'Loot actions' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Done editing Loot' }));
    expect(done).toBe(1);
  });
});
