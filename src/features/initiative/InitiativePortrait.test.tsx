import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { InitiativeView } from './InitiativeView';
import { exampleFiles } from '../campaign/example';
import { MemoryFs } from '../campaign/fs/memoryFs';
import { useCampaign } from '../campaign/campaignStore';
import { useDocuments } from '../documents/documentStore';
import { parseDataFile } from '../../types/dataFile';
import type { Initiative } from '../../types/initiative';

// jsdom has no object URLs: pretend every portrait path resolves to an image.
vi.mock('../stat-sheet/portrait', () => ({
  usePortraitUrl: (path: string | undefined) => (path ? `blob:${path}` : null),
}));

const ENCOUNTER = 'encounters/goblin-ambush.json';
const ARIA = 'characters/aria-windrunner.json';

beforeEach(async () => {
  const aria = JSON.parse(exampleFiles[ARIA]);
  aria.portrait = 'portraits/aria.png';
  await useCampaign
    .getState()
    .openFs(new MemoryFs('Test', { ...exampleFiles, [ARIA]: JSON.stringify(aria) }), 'folder');
  useDocuments.setState({ docs: {} });
});

describe('initiative portraits', () => {
  it('enlarges a portrait on click, like on the stat sheet', async () => {
    const parsed = parseDataFile(exampleFiles[ENCOUNTER]);
    render(
      <InitiativeView
        initiative={(parsed as { data: Initiative }).data}
        mode="view"
        writable
        onChange={() => undefined}
      />,
    );
    await waitFor(() => expect(useDocuments.getState().docs[ARIA]?.parsed.status).toBe('valid'));
    const button = await screen.findByRole('button', { name: 'Enlarge portrait of Aria Windrunner' });
    fireEvent.click(button);
    expect(screen.getByRole('img', { name: 'Portrait of Aria Windrunner', hidden: true })).toHaveAttribute(
      'src',
      'blob:portraits/aria.png',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Close portrait', hidden: true }));
    expect(screen.queryByRole('img', { name: 'Portrait of Aria Windrunner', hidden: true })).toBeNull();
  });

  it('gives the turn on click and enlarges on Shift+click', async () => {
    const parsed = parseDataFile(exampleFiles[ENCOUNTER]);
    const onChange = vi.fn();
    render(
      <InitiativeView initiative={(parsed as { data: Initiative }).data} mode="view" writable onChange={onChange} />,
    );
    await waitFor(() => expect(useDocuments.getState().docs[ARIA]?.parsed.status).toBe('valid'));
    const goblin = screen.getByRole('button', { name: 'Give Goblin 1 the turn' });
    fireEvent.click(goblin, { shiftKey: true });
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Close portrait', hidden: true })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close portrait', hidden: true }));
    fireEvent.click(goblin);
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ currentTurn: 1, round: 1 }));
    // Without initiative there is no turn to give: the portrait only enlarges.
    expect(screen.getByRole('button', { name: 'Enlarge portrait of Wolf' })).toBeInTheDocument();
  });
});
