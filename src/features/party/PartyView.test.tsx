import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { PartyView } from './PartyView';
import { exampleFiles } from '../campaign/example';
import { MemoryFs } from '../campaign/fs/memoryFs';
import { useCampaign } from '../campaign/campaignStore';
import { useDocuments } from '../documents/documentStore';
import { DRAG_TYPE } from '../campaign/actions';
import { newParty, type Party } from '../../types/party';
import { serializeDataFile } from '../../types/dataFile';
import { newStatSheet, type StatSheet } from '../../types/statSheet';
import { defaultSettings, useSettings } from '../settings/settingsStore';

const ARIA = 'characters/aria-windrunner.json';
const MIRA = 'characters/mira.json';
const mira: StatSheet = {
  ...newStatSheet('Mira'),
  hitPoints: { current: 4, max: 12, temp: 0 },
  resources: [{ name: 'Ki points', max: 2, used: 2, recharge: 'short' }],
};

let latest: Party;
function Harness({ initial, mode = 'view' }: { initial: Party; mode?: 'edit' | 'view' }) {
  const [party, setParty] = useState(initial);
  return (
    <PartyView
      path="parties/heroes.json"
      party={party}
      mode={mode}
      writable
      onChange={(next) => {
        latest = next;
        setParty(next);
      }}
    />
  );
}

const sheetOf = (path: string) => (useDocuments.getState().docs[path].parsed as { data: StatSheet }).data;

beforeEach(async () => {
  useSettings.setState({ ...defaultSettings });
  await useCampaign.getState().openFs(
    new MemoryFs('Test', {
      ...exampleFiles,
      [MIRA]: serializeDataFile(mira),
      'parties/others.json': serializeDataFile({ ...newParty('Others'), members: [MIRA] }),
    }),
    'folder',
  );
  useDocuments.setState({ docs: {} });
});

describe('PartyView', () => {
  it('lists members with hit points and resources, and rests the whole group', async () => {
    render(<Harness initial={{ ...newParty('Heroes'), members: [ARIA, MIRA] }} />);
    const card = await screen.findByRole('listitem', { name: 'Mira' });
    expect(within(card).getByText('4 / 12')).toBeInTheDocument();
    expect(within(card).getByRole('group', { name: 'Mira Ki points: 0 of 2 left' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Short rest/ }));
    await waitFor(() => expect(sheetOf(MIRA).resources![0].used).toBe(0));
    expect(screen.getByRole('status')).toHaveTextContent('Short rest: Mira (Ki points).');
    fireEvent.click(screen.getByRole('button', { name: /Long rest/ }));
    await waitFor(() => expect(sheetOf(MIRA).hitPoints.current).toBe(12));
  });

  it('adds dropped stat sheets and the members of dropped parties', async () => {
    render(<Harness initial={newParty('Heroes')} />);
    const view = screen.getByText(/No members yet/).closest('.party') as HTMLElement;
    const drop = (path: string) =>
      fireEvent.drop(view, { dataTransfer: { types: [DRAG_TYPE], getData: () => path, dropEffect: 'none' } });
    drop(ARIA);
    await waitFor(() => expect(latest.members).toEqual([ARIA]));
    drop('parties/others.json');
    await waitFor(() => expect(latest.members).toEqual([ARIA, MIRA]));
  });

  it('reorders and removes members in edit mode', async () => {
    render(<Harness initial={{ ...newParty('Heroes'), members: [ARIA, MIRA] }} mode="edit" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Move Mira up' }));
    expect(latest.members).toEqual([MIRA, ARIA]);
    fireEvent.click(screen.getByRole('button', { name: 'Remove Aria Windrunner from the party' }));
    expect(latest.members).toEqual([MIRA]);
  });
});
