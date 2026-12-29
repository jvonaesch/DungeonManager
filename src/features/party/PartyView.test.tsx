import { useLibraryPicker, type SheetOrigin } from '../library/libraryPicker';
import { beforeEach, describe, expect, it } from 'vitest';
import { act, createEvent, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { PartyView } from './PartyView';
import { exampleFiles } from '../campaign/example';
import { MemoryFs } from '../campaign/fs/memoryFs';
import { useCampaign } from '../campaign/campaignStore';
import { useDocuments } from '../documents/documentStore';
import { DRAG_TYPE } from '../campaign/actions';
import { newParty, partySchema, type Party } from '../../types/party';
import { serializeDataFile } from '../../types/dataFile';
import { newStatSheet, type StatSheet } from '../../types/statSheet';
import { defaultSettings, useSettings } from '../settings/settingsStore';
import { adHocMember, MEMBER_DRAG_TYPE } from './partyMembers';
import { isSubmenu, useMenuStore } from '../../app/menu/menuStore';

const ARIA = 'characters/aria-windrunner.json';
const MIRA = 'characters/mira.json';
const mira: StatSheet = {
  ...newStatSheet('Mira'),
  hitPoints: { current: 4, max: 12, temp: 0 },
  resources: [{ name: 'Ki points', max: 2, used: 2, recharge: 'short' }],
};
const MAGE = 'characters/mage.json';
const mage: StatSheet = {
  ...newStatSheet('Mage'),
  spellcasting: {
    ability: 'int',
    slots: [],
    spells: [
      { name: 'Fire Bolt', level: 0, range: '120 feet', description: 'A mote of fire.' },
      { name: 'Bless', level: 1, concentration: true, duration: 'Up to 1 minute' },
    ],
  },
  features: [{ name: 'Arcane Recovery', description: 'Recover slots on a short rest.' }],
};
/** A party whose members are the given sheets, synced (the first party format). */
const partyOf = (...paths: string[]): Party => partySchema.parse({ ...newParty('Heroes'), members: paths });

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
const dataTransfer = (data: Record<string, string>) => ({
  types: Object.keys(data),
  getData: (type: string) => data[type] ?? '',
  dropEffect: 'none',
});

beforeEach(async () => {
  useSettings.setState({ ...defaultSettings });
  await useCampaign.getState().openFs(
    new MemoryFs('Test', {
      ...exampleFiles,
      [MIRA]: serializeDataFile(mira),
      [MAGE]: serializeDataFile(mage),
      'parties/others.json': serializeDataFile(partyOf(MIRA)),
    }),
    'folder',
  );
  useDocuments.setState({ docs: {} });
});

describe('PartyView', () => {
  it('shows members like the initiative and rests the whole group', async () => {
    render(<Harness initial={partyOf(ARIA, MIRA)} />);
    const card = await screen.findByRole('listitem', { name: 'Mira' });
    expect(within(card).getByLabelText('Mira current hit points')).toHaveValue('4');
    expect(card.querySelector('.combatant__hp')).toHaveTextContent(/\/\s*12/);
    expect(within(card).getByLabelText('Armor Class')).toBeInTheDocument();
    expect(within(card).getByRole('img', { name: 'Synced with stat sheet' })).toBeInTheDocument();
    // No damage field; resources only behind the bolt, not repeated below it.
    expect(within(card).queryByRole('button', { name: 'Damage Mira' })).toBeNull();
    expect(within(card).queryByRole('group', { name: 'Mira Ki points: 0 of 2 left' })).toBeNull();
    fireEvent.click(within(card).getByRole('button', { name: 'Show Mira resources' }));
    expect(within(card).getByRole('group', { name: 'Mira Ki points: 0 of 2 left' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Short rest/ }));
    // Characters with hit dice and missing hit points get the popup first.
    fireEvent.click(await screen.findByRole('button', { name: 'Rest without spending', hidden: true }));
    await waitFor(() => expect(sheetOf(MIRA).resources![0].used).toBe(0));
    expect(screen.getByRole('status')).toHaveTextContent('Short rest: Mira (Ki points).');
    fireEvent.click(screen.getByRole('button', { name: /Long rest/ }));
    await waitFor(() => expect(sheetOf(MIRA).hitPoints.current).toBe(12));
  });

  it('collects the hit dice of hurt characters in one short rest popup', async () => {
    render(<Harness initial={partyOf(ARIA, MIRA)} />);
    await screen.findByRole('listitem', { name: 'Mira' });
    act(() => useDocuments.getState().setText(MIRA, serializeDataFile({ ...sheetOf(MIRA), hitDice: '2d8' })));
    fireEvent.click(screen.getByRole('button', { name: /Short rest/ }));
    fireEvent.click(await screen.findByText('Mira', { selector: 'summary span' }));
    fireEvent.click(screen.getByRole('button', { name: /^Roll d8 hit die of Mira/, hidden: true }));
    fireEvent.click(
      await screen.findByRole('button', { name: 'Rest (1 hit die spent)', hidden: true }, { timeout: 4000 }),
    );
    await waitFor(() => expect(sheetOf(MIRA).hitDiceUsed).toEqual({ '8': 1 }));
    expect(sheetOf(MIRA).hitPoints.current).toBeGreaterThan(4);
  });

  it('edits hit points, status effects and concentration of synced members on their sheet', async () => {
    render(<Harness initial={partyOf(ARIA, MIRA)} />);
    const mira = await screen.findByRole('listitem', { name: 'Mira' });
    const hp = within(mira).getByLabelText('Mira current hit points');
    fireEvent.change(hp, { target: { value: '9' } });
    fireEvent.keyDown(hp, { key: 'Enter' });
    await waitFor(() => expect(sheetOf(MIRA).hitPoints.current).toBe(9));
    const aria = screen.getByRole('listitem', { name: 'Aria Windrunner' });
    // No concentration line while not concentrating; the spell slots are only in the resource panel.
    expect(within(aria).queryByText(/Concentrating on/)).toBeNull();
    expect(within(aria).queryByRole('region', { name: 'Spell slots' })).toBeNull();
    fireEvent.click(within(aria).getByRole('button', { name: 'Show Aria Windrunner resources' }));
    expect(within(aria).getByRole('region', { name: 'Spell slots' })).toBeInTheDocument();
  });

  it('gives status effects a duration, on the sheet for synced members', async () => {
    render(<Harness initial={partyOf(ARIA, MIRA)} />);
    const mira = await screen.findByRole('listitem', { name: 'Mira' });
    fireEvent.click(within(mira).getByRole('button', { name: 'Add a status effect to Mira' }));
    const input = within(mira).getByLabelText('Add to mira status effects');
    fireEvent.change(input, { target: { value: 'Bless' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() => expect(sheetOf(MIRA).statusEffects).toContain('Bless'));
    fireEvent.change(within(mira).getByLabelText('Mira Bless rounds left'), { target: { value: '10' } });
    await waitFor(() => expect(sheetOf(MIRA).effectRounds).toEqual({ Bless: 10 }));
  });

  it('adds dropped stat sheets, the members of dropped parties and members dragged from other parties', async () => {
    render(<Harness initial={newParty('Heroes')} />);
    const view = screen.getByText(/No members yet/).closest('.party') as HTMLElement;
    fireEvent.drop(view, { dataTransfer: dataTransfer({ [DRAG_TYPE]: ARIA }) });
    await waitFor(() => expect(latest.members.map((m) => m.name)).toEqual(['Aria Windrunner']));
    fireEvent.drop(view, { dataTransfer: dataTransfer({ [DRAG_TYPE]: 'parties/others.json' }) });
    await waitFor(() => expect(latest.members.map((m) => m.name)).toEqual(['Aria Windrunner', 'Mira']));
    const guard = { ...adHocMember('Guard'), id: 'guard' };
    fireEvent.drop(view, {
      dataTransfer: dataTransfer({
        [MEMBER_DRAG_TYPE]: JSON.stringify({ party: 'parties/others.json', member: guard }),
      }),
    });
    await waitFor(() => expect(latest.members.map((m) => m.name)).toEqual(['Aria Windrunner', 'Mira', 'Guard']));
  });

  it('reorders members dropped on another card, and removes members in view mode', async () => {
    const initial = partyOf(ARIA, MIRA);
    render(<Harness initial={initial} />);
    const aria = await screen.findByRole('listitem', { name: 'Aria Windrunner' });
    const drag = JSON.stringify({ party: 'parties/heroes.json', member: initial.members[1] });
    fireEvent.drop(aria, { dataTransfer: dataTransfer({ [MEMBER_DRAG_TYPE]: drag }) });
    expect(latest.members.map((m) => m.statSheet)).toEqual([MIRA, ARIA]);
    fireEvent.click(screen.getByRole('button', { name: 'Remove Aria Windrunner from the party' }));
    expect(latest.members.map((m) => m.statSheet)).toEqual([MIRA]);
  });

  it('swaps a member dropped on the middle of a card and inserts one dropped near its edge', async () => {
    const initial = partyOf(ARIA, MIRA, MAGE);
    render(<Harness initial={initial} />);
    const box = { left: 0, top: 0, width: 300, height: 400, right: 300, bottom: 400, x: 0, y: 0, toJSON: () => ({}) };
    const card = (name: string) => {
      const element = screen.getByRole('listitem', { name });
      element.getBoundingClientRect = () => box;
      return element;
    };
    await screen.findByRole('listitem', { name: 'Mage' });
    // jsdom has no DragEvent, so the pointer position is set on the event by hand.
    const dropAt = (element: HTMLElement, init: object, clientX: number, clientY: number) => {
      const event = createEvent.drop(element, init);
      Object.defineProperties(event, { clientX: { value: clientX }, clientY: { value: clientY } });
      fireEvent(element, event);
    };
    let members = initial.members;
    const drag = (i: number) => ({
      dataTransfer: dataTransfer({
        [MEMBER_DRAG_TYPE]: JSON.stringify({ party: 'parties/heroes.json', member: members[i] }),
      }),
    });
    // Middle of Mage's card: Aria and Mage swap, Mira stays.
    dropAt(card('Mage'), drag(0), 150, 200);
    expect(latest.members.map((m) => m.statSheet)).toEqual([MAGE, MIRA, ARIA]);
    members = latest.members;
    // Bottom edge of Mira's card: Mage moves after Mira, the others shift up.
    dropAt(card('Mira'), drag(0), 150, 390);
    expect(latest.members.map((m) => m.statSheet)).toEqual([MIRA, MAGE, ARIA]);
    members = latest.members;
    // Top edge of Mira's card: Aria moves before Mira, the others shift down.
    dropAt(card('Mira'), drag(2), 150, 10);
    expect(latest.members.map((m) => m.statSheet)).toEqual([ARIA, MIRA, MAGE]);
  });

  it('puts the dragged member into the drag data', async () => {
    render(<Harness initial={partyOf(MIRA)} />);
    const card = await screen.findByRole('listitem', { name: 'Mira' });
    const data: Record<string, string> = {};
    fireEvent.dragStart(card.querySelector('.party__member-head')!, {
      dataTransfer: { setData: (type: string, value: string) => (data[type] = value), effectAllowed: 'none' },
    });
    expect(JSON.parse(data[MEMBER_DRAG_TYPE])).toMatchObject({
      party: 'parties/heroes.json',
      member: { name: 'Mira' },
    });
    expect(data[DRAG_TYPE]).toBeUndefined();
  });

  it('drags the whole party by its name, like its file', async () => {
    render(<Harness initial={partyOf(MIRA)} />);
    const data: Record<string, string> = {};
    fireEvent.dragStart(await screen.findByRole('heading', { name: 'Heroes' }), {
      dataTransfer: { setData: (type: string, value: string) => (data[type] = value), effectAllowed: 'none' },
    });
    expect(data[DRAG_TYPE]).toBe('parties/heroes.json');
  });

  it('switches a single member card to edit mode from its more menu, and back with the tick', async () => {
    render(<Harness initial={partyOf(ARIA, MIRA)} />);
    const card = await screen.findByRole('listitem', { name: 'Mira' });
    expect(within(card).queryByLabelText('Mira maximum hit points')).toBeNull();
    useMenuStore.setState({ open: null });
    fireEvent.click(within(card).getByRole('button', { name: 'Mira actions' }));
    const edit = useMenuStore.getState().open!.items.find((i) => i !== 'separator' && i.label === 'Edit');
    act(() => (edit as { onSelect: () => void }).onSelect());
    expect(within(card).getByRole('button', { name: 'Done editing Mira' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Done editing Aria Windrunner' })).toBeNull();
    fireEvent.click(within(card).getByRole('button', { name: 'Done editing Mira' }));
    expect(within(card).getByRole('button', { name: 'Mira actions' })).toBeInTheDocument();
  });

  it('adds ad-hoc members, edits their values and edits them in edit mode', async () => {
    render(<Harness initial={partyOf(ARIA)} mode="edit" />);
    fireEvent.click(screen.getByRole('button', { name: 'Add members' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Ad hoc' }));
    fireEvent.change(screen.getByLabelText('Ad-hoc name'), { target: { value: 'Torch bearer' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add 1' }));
    expect(latest.members[1]).toMatchObject({ name: 'Torch bearer', hp: { current: 10, max: 10, temp: 0 } });
    const card = screen.getByRole('listitem', { name: 'Torch bearer' });
    expect(within(card).getByRole('img', { name: 'Ad hoc, without a stat sheet' })).toBeInTheDocument();
    fireEvent.change(within(card).getByLabelText('Torch bearer maximum hit points'), { target: { value: '6' } });
    expect(latest.members[1].hp.max).toBe(6);
    // The order is changed by dragging a card or with *Move up* in its menu (there are no arrow buttons).
    expect(within(card).queryByRole('button', { name: 'Move Torch bearer up' })).toBeNull();
  });

  it('adds from the library, from a file and ad hoc through the add card', async () => {
    const goblin: StatSheet = { ...newStatSheet('Goblin'), kind: 'creature' };
    render(<Harness initial={partyOf(ARIA)} />);
    const card = () => screen.getByRole('region', { name: 'Add members' });
    const open = () => fireEvent.click(screen.getByRole('button', { name: 'Add members' }));
    /** Chooses a stat sheet in the library popup (as the popup would), then adds. */
    const fromLibrary = async (sheet: StatSheet, origin: SheetOrigin) => {
      open();
      fireEvent.click(within(card()).getByRole('button', { name: 'Choose library entry…' }));
      const state = useLibraryPicker.getState();
      if (state.mode !== 'pick' || state.kind !== 'sheets') throw new Error('no stat sheet picker');
      act(() => state.onPick(sheet, origin));
      act(() => useLibraryPicker.setState({ mode: null }, true));
      await act(async () => fireEvent.click(within(card()).getByRole('button', { name: 'Add 1' })));
    };

    await fromLibrary(mira, { from: 'library' });
    await waitFor(() => expect(latest.members).toHaveLength(2));
    expect(latest.members[1]).toMatchObject({ name: 'Mira' });
    expect(latest.members[1].statSheet).toBeUndefined();

    await fromLibrary(mage, { from: 'file', path: MAGE });
    await waitFor(() => expect(latest.members).toHaveLength(3));
    expect(latest.members[2]).toMatchObject({ statSheet: MAGE });

    useSettings.setState({ srdDrop: 'file' });
    await fromLibrary(goblin, { from: 'srd' });
    await waitFor(() => expect(latest.members).toHaveLength(4));
    expect(latest.members[3]).toMatchObject({ statSheet: 'parties/Goblin.json' });

    // From file: dropping a sidebar file on the drop field fills the path; nothing is added until Add.
    open();
    fireEvent.click(within(card()).getByRole('radio', { name: 'From file' }));
    const drop = within(card()).getByLabelText('Drop a file here');
    const data = dataTransfer({ [DRAG_TYPE]: MIRA });
    fireEvent.dragOver(drop, { dataTransfer: data });
    fireEvent.drop(drop, { dataTransfer: data });
    expect(within(card()).getByRole('combobox', { name: 'File path' })).toHaveValue(MIRA);
    expect(latest.members).toHaveLength(4);
    await waitFor(() => expect(within(card()).getByRole('button', { name: 'Add 1' })).toBeEnabled());
    await act(async () => fireEvent.click(within(card()).getByRole('button', { name: 'Add 1' })));
    await waitFor(() => expect(latest.members).toHaveLength(5));
    expect(latest.members[4]).toMatchObject({ statSheet: MIRA });

    // Ad hoc: the quantity adds that many.
    open();
    fireEvent.click(within(card()).getByRole('radio', { name: 'Ad hoc' }));
    fireEvent.change(within(card()).getByLabelText('Ad-hoc name'), { target: { value: 'Guard' } });
    fireEvent.change(within(card()).getByLabelText('Quantity'), { target: { value: '2' } });
    fireEvent.click(within(card()).getByRole('button', { name: 'Add 2' }));
    await waitFor(() => expect(latest.members).toHaveLength(7));
  });

  it('inspects spells and features from the button bar and concentrates from there', async () => {
    render(<Harness initial={partyOf(MAGE)} />);
    const card = await screen.findByRole('listitem', { name: 'Mage' });
    const bar = within(card).getByRole('toolbar', { name: 'Mage tools' });
    expect(within(card).queryByRole('region', { name: 'Mage spell list' })).toBeNull();
    fireEvent.click(within(bar).getByRole('button', { name: 'Mage spell list' }));
    const list = within(card).getByRole('region', { name: 'Mage spell list' });
    expect(within(list).getByText('Cantrips')).toBeInTheDocument();
    const fireBolt = within(list).getByText('Fire Bolt').closest('details')!;
    fireEvent.click(within(fireBolt).getByText('Fire Bolt'));
    expect(fireBolt).toHaveAttribute('open');
    expect(within(fireBolt).getByText('A mote of fire.')).toBeInTheDocument();
    fireEvent.click(within(list).getByRole('button', { name: 'Concentrate on Bless' }));
    await waitFor(() => expect(sheetOf(MAGE).concentration).toBe('Bless'));
    // While concentrating, one small line with the spell and End.
    const line = within(card).getByText(/Concentrating on/);
    expect(line).toHaveTextContent('Concentrating on Bless');
    fireEvent.click(within(card).getByRole('button', { name: "End Mage's concentration on Bless" }));
    await waitFor(() => expect(sheetOf(MAGE).concentration).toBeNull());
    // One panel at a time: the feature list replaces the spell list.
    fireEvent.click(within(bar).getByRole('button', { name: 'Mage feature list' }));
    expect(within(card).queryByRole('region', { name: 'Mage spell list' })).toBeNull();
    expect(within(card).getByRole('region', { name: 'Mage feature list' })).toHaveTextContent('Arcane Recovery');
    // The resources (action economy) unfold from the rightmost arrow.
    fireEvent.click(within(bar).getByRole('button', { name: 'Show Mage resources' }));
    expect(within(card).getByRole('region', { name: 'Mage resources' })).toHaveTextContent('Reaction');
  });

  it('adds members in view mode too', async () => {
    render(<Harness initial={partyOf(ARIA)} />);
    // Behind a plus button, like in the initiative; it folds back after adding.
    const toggle = await screen.findByRole('button', { name: 'Add members' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(toggle);
    expect(screen.getByRole('button', { name: 'Close add members' })).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(screen.getByRole('radio', { name: 'Ad hoc' }));
    fireEvent.change(screen.getByLabelText('Ad-hoc name'), { target: { value: 'Torch bearer' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add 1' }));
    expect(latest.members[1]).toMatchObject({ name: 'Torch bearer' });
    expect(screen.getByRole('button', { name: 'Add members' })).toHaveAttribute('aria-expanded', 'false');
  });
});

describe('PartyView notes', () => {
  it('shows a notes panel at the bottom that edits the party notes, unless switched off', async () => {
    render(<Harness initial={{ ...partyOf(ARIA), notes: 'Meet at the inn' }} />);
    const panel = await screen.findByRole('textbox', { name: 'Notes' });
    expect(panel).toHaveTextContent('Meet at the inn');
    expect(document.querySelector('.party > .sheet__notes')).not.toBeNull();
    expect(document.querySelector('.party')?.lastElementChild).toBe(document.querySelector('.sheet__notes'));
  });

  it('hides the notes panel with the setting', () => {
    useSettings.setState({ showNotes: false });
    render(<Harness initial={{ ...partyOf(ARIA), notes: 'Meet at the inn' }} />);
    expect(screen.queryByRole('button', { name: 'Enlarge notes' })).toBeNull();
  });
});

describe('right-click on a member card', () => {
  it('opens the card options, and the library entries for a linked sheet', async () => {
    useMenuStore.setState({ open: null });
    render(<Harness initial={partyOf(ARIA, MIRA)} />);
    const card = await screen.findByRole('listitem', { name: 'Mira' });
    await within(card).findByLabelText('Mira current hit points');
    fireEvent.contextMenu(card);
    const labels = useMenuStore
      .getState()
      .open!.items.flatMap((i) => (i === 'separator' ? [] : isSubmenu(i) ? [i.label] : [i.label]));
    expect(labels).toEqual(expect.arrayContaining(['Edit', 'Move up', 'Move down', 'Remove from party']));
    // The card index's layout: the link's own submenu holds opening the sheet and the save-to-library entries.
    const items = useMenuStore.getState().open!.items;
    const link = items.find((i) => i !== 'separator' && isSubmenu(i) && i.label.startsWith('Linked to'));
    const inside = link && isSubmenu(link) ? link.submenu.map((e) => (e === 'separator' ? '-' : e.label)) : [];
    expect(inside).toContain('Open stat sheet');
    expect(inside).toContain('Unlink');
    expect(inside.some((l) => /global library/.test(l))).toBe(true);
  });
});
