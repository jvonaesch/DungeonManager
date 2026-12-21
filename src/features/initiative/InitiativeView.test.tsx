import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, createEvent, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { isSubmenu, useMenuStore, type MenuItem } from '../../app/menu/menuStore';
import { useState } from 'react';
import { InitiativeView } from './InitiativeView';
import { exampleFiles } from '../campaign/example';
import { MemoryFs } from '../campaign/fs/memoryFs';
import { useCampaign } from '../campaign/campaignStore';
import { useDocuments } from '../documents/documentStore';
import { parseDataFile } from '../../types/dataFile';
import type { Initiative } from '../../types/initiative';
import type { StatSheet } from '../../types/statSheet';
import { useRoller } from '../dice/rollerStore';
import { defaultSettings, useSettings } from '../settings/settingsStore';
import { useConfirmStore } from '../../app/dialogs/confirmStore';
import { DRAG_TYPE } from '../campaign/actions';
import { scrollIntoCenter } from './scrollIntoCenter';
import { useUi } from '../../app/uiStore';

vi.mock('./scrollIntoCenter', () => ({ scrollIntoCenter: vi.fn() }));

const ENCOUNTER = 'encounters/goblin-ambush.json';
const ARIA = 'characters/aria-windrunner.json';

const ambush = (() => {
  const parsed = parseDataFile(exampleFiles[ENCOUNTER]);
  if (parsed.status !== 'valid') throw new Error('example is invalid');
  return parsed.data as Initiative;
})();

let latest: Initiative;

/** Renders the view with its own state, like the document panel does with the file. */
function Harness({ mode, writable }: { mode: 'edit' | 'view'; writable: boolean }) {
  const [initiative, setInitiative] = useState(ambush);
  return (
    <InitiativeView
      path={ENCOUNTER}
      initiative={initiative}
      mode={mode}
      writable={writable}
      onChange={(next) => {
        latest = next;
        setInitiative(next);
      }}
    />
  );
}

async function renderView(mode: 'edit' | 'view' = 'view', writable = true) {
  latest = ambush;
  render(<Harness mode={mode} writable={writable} />);
  // Wait until the linked sheets are loaded (Aria's AC 15 comes from her sheet).
  await waitFor(() => expect(useDocuments.getState().docs[ARIA]?.parsed.status).toBe('valid'));
}

const addCard = () => screen.getByRole('region', { name: 'Add participants' });
const row = (name: string) => screen.getByRole('listitem', { name: new RegExp(`^${name}`) });
const ariaSheet = () => useDocuments.getState().docs[ARIA].parsed as { data: StatSheet };
/** Deals damage or healing: type the amount between the sword and the cross, then press one of them. */
function hit(item: HTMLElement, name: string, kind: 'damage' | 'heal', amount: string) {
  fireEvent.change(within(item).getByLabelText(`Damage or healing amount for ${name}`), { target: { value: amount } });
  fireEvent.click(within(item).getByRole('button', { name: `${kind === 'damage' ? 'Damage' : 'Heal'} ${name}` }));
}

beforeEach(async () => {
  useSettings.setState({ ...defaultSettings, diceAnimation: false });
  await useCampaign.getState().openFs(new MemoryFs('Test', { ...exampleFiles }), 'folder');
  useDocuments.setState({ docs: {} });
});

afterEach(() => {
  act(() => useRoller.getState().close());
  vi.useRealTimers();
});

/** Opens the concentration icon of a participant, types the spell and presses Enter. */
function startConcentration(scope: HTMLElement, name: string, spell: string) {
  fireEvent.click(within(scope).getByRole('button', { name: `${name} concentrating on` }));
  const field = within(scope).getByLabelText(`${name} concentrating on`);
  fireEvent.change(field, { target: { value: spell } });
  fireEvent.keyDown(field, { key: 'Enter' });
}

describe('InitiativeView', () => {
  it('lists the cards in columns only when the setting is on', async () => {
    await renderView();
    const list = screen.getByRole('list', { name: 'Turn order' });
    expect(list).not.toHaveClass('initiative__list--columns');
    act(() => useSettings.getState().update({ initiativeColumns: true }));
    expect(list).toHaveClass('initiative__list--columns');
  });

  it('lists participants in turn order and marks the current turn', async () => {
    await renderView();
    const items = [...screen.getByRole('list', { name: 'Turn order' }).children];
    expect(items.map((li) => li.getAttribute('aria-label'))).toEqual([
      'Aria Windrunner, current turn',
      'Goblin 1',
      'Goblin 2',
      null, // separator: the wolf has no initiative
      'Wolf',
    ]);
    expect(items[3]).toHaveAttribute('role', 'separator');
    expect(items[0]).toHaveAttribute('aria-current', 'step');
    // The source shows as an icon next to the name with the text as its label and hover title.
    expect(within(row('Aria Windrunner')).getByRole('img', { name: 'Synced with stat sheet' })).toBeInTheDocument();
    expect(screen.getAllByRole('img', { name: 'Copy of stat sheet' })).toHaveLength(2);
    expect(within(row('Wolf')).getByRole('img', { name: 'Ad hoc, without a stat sheet' })).toBeInTheDocument();
    // The initiative field has no up / down buttons; temporary hit points are labelled Temp.
    expect(screen.queryByRole('button', { name: /Increase .* initiative/ })).toBeNull();
    // The hourglass in the initiative frame rolls initiative.
    const roll = within(row('Goblin 1')).getByRole('button', { name: 'Roll Goblin 1 initiative: 1d20 + 2' });
    expect(roll.closest('.combatant__initiative')).not.toBeNull();
    expect(within(row('Wolf')).getByLabelText('Wolf temporary hit points')).toBeInTheDocument();
  });

  it('switches a single card to edit mode with its pencil', async () => {
    await renderView();
    expect(screen.queryByLabelText('Participant name')).toBeNull();
    fireEvent.click(within(row('Wolf')).getByRole('button', { name: 'Edit Wolf' }));
    // Only the wolf's card is in edit mode.
    expect(within(row('Wolf')).getByLabelText('Participant name')).toHaveValue('Wolf');
    expect(screen.getAllByLabelText('Participant name')).toHaveLength(1);
    fireEvent.change(within(row('Wolf')).getByLabelText('Participant name'), { target: { value: 'Dire wolf' } });
    expect(latest.participants.find((p) => p.id === 'wolf')?.name).toBe('Dire wolf');
    fireEvent.click(within(row('Dire wolf')).getByRole('button', { name: 'Done editing Dire wolf' }));
    expect(screen.queryByLabelText('Participant name')).toBeNull();
  });

  it('has no card pencils while the whole tab is in edit mode', async () => {
    await renderView('edit');
    expect(screen.queryByRole('button', { name: /^Edit / })).toBeNull();
  });

  it('reorders cards by dragging their head: swap in the middle, before or after near the edges', async () => {
    await renderView();
    const ids = () => latest.participants.map((p) => p.id);
    const start = ids();
    // Drag a card's head and drop it at a height of a 90 px tall card (jsdom has no DragEvent: positions by hand).
    const dragAndDrop = (from: string, onto: string, clientY: number) => {
      const data: Record<string, string> = {};
      fireEvent.dragStart(row(from).querySelector('.combatant__head')!, {
        dataTransfer: { setData: (type: string, value: string) => (data[type] = value), effectAllowed: 'none' },
      });
      const target = row(onto);
      target.getBoundingClientRect = () => ({ top: 0, height: 90 }) as DOMRect;
      const event = createEvent.drop(target, {
        dataTransfer: { types: Object.keys(data), getData: (type: string) => data[type] ?? '' },
      });
      Object.defineProperties(event, { clientY: { value: clientY } });
      fireEvent(target, event);
    };
    const [first, second, third] = start;
    const name = (id: string) => ambush.participants.find((p) => p.id === id)!.name;
    dragAndDrop(name(third), name(first), 45);
    expect(ids().slice(0, 3)).toEqual([third, second, first]);
    dragAndDrop(name(first), name(third), 5);
    expect(ids().slice(0, 3)).toEqual([first, third, second]);
    // The turn stays with whoever had it.
    expect(latest.participants[latest.currentTurn].id).toBe(ambush.participants[ambush.currentTurn].id);
    // Dragged up from below the separator, the wolf sits at the top but still has no initiative (and no turn).
    dragAndDrop('Wolf', name(first), 5);
    expect(latest.participants[0]).toMatchObject({ name: 'Wolf', initiative: null });
    expect(screen.queryByRole('separator')).not.toBeInTheDocument();
    // Swapped back to the end, the wolf forms the block again; a card dropped into it loses its initiative.
    dragAndDrop(name(second), 'Wolf', 45);
    expect(ids().at(-1)).toBe('wolf');
    expect(screen.getByRole('separator')).toBeInTheDocument();
    dragAndDrop(name(first), 'Wolf', 5);
    expect(latest.participants.at(-2)).toMatchObject({ id: first, initiative: null });
  });

  it('advances turns and rounds', async () => {
    await renderView();
    const next = screen.getByRole('button', { name: /Next turn/ });
    // The wolf has no initiative and never gets a turn: a round is Aria and the two goblins.
    for (let i = 0; i < 3; i++) fireEvent.click(next);
    expect(latest.round).toBe(2);
    expect(latest.currentTurn).toBe(0);
    fireEvent.click(screen.getByRole('button', { name: /Previous/ }));
    expect([latest.round, latest.currentTurn]).toEqual([1, 2]);
  });

  it('keeps the separator above everyone while nobody has initiative', async () => {
    await renderView();
    for (const name of ['Aria Windrunner', 'Goblin 1', 'Goblin 2'])
      fireEvent.change(screen.getByLabelText(`${name} initiative`), { target: { value: '' } });
    const items = [...screen.getByRole('list', { name: 'Turn order' }).children];
    expect(items[0]).toHaveAttribute('role', 'separator');
    expect(items).toHaveLength(5);
  });

  it('clears an initiative so the participant moves below the separator and gets no turn', async () => {
    await renderView();
    fireEvent.change(screen.getByLabelText('Goblin 2 initiative'), { target: { value: '' } });
    expect(latest.participants[2].initiative).toBeNull();
    const items = [...screen.getByRole('list', { name: 'Turn order' }).children];
    expect(items.map((li) => li.getAttribute('aria-label'))).toEqual([
      'Aria Windrunner, current turn',
      'Goblin 1',
      null,
      'Goblin 2',
      'Wolf',
    ]);
    const next = screen.getByRole('button', { name: /Next turn/ });
    fireEvent.click(next);
    fireEvent.click(next);
    expect([latest.round, latest.currentTurn]).toEqual([2, 0]);

    // Typing a value brings the wolf back into the turn order.
    fireEvent.change(screen.getByLabelText('Wolf initiative'), { target: { value: '5' } });
    expect(latest.participants.find((p) => p.name === 'Wolf')?.initiative).toBe(5);
    expect(row('Wolf')).toBeInTheDocument();
  });

  it('scrolls the new active participant into view on a turn change', async () => {
    await renderView();
    const scroll = vi.mocked(scrollIntoCenter);
    scroll.mockClear();
    fireEvent.click(screen.getByRole('button', { name: /Next turn/ }));
    expect(scroll).toHaveBeenCalledTimes(1);
    expect(scroll.mock.calls[0][0]).toHaveAttribute('aria-current', 'step');
    expect(scroll.mock.calls[0][0]).toBe(screen.getByRole('list', { name: 'Turn order' }).children[1]);
    fireEvent.click(screen.getByRole('button', { name: /Previous/ }));
    expect(scroll).toHaveBeenCalledTimes(2);
  });

  it('applies damage to a creature copy without touching its sheet', async () => {
    await renderView();
    const goblin = row('Goblin 1');
    hit(goblin, 'Goblin 1', 'damage', '9');
    expect(latest.participants[1].hp.current).toBe(0);
    expect(row('Goblin 1')).toHaveAccessibleName('Goblin 1, down');
  });

  describe('damage and heal buttons', () => {
    it('applies the amount with the sword and clears the field', async () => {
      await renderView();
      const goblin = row('Goblin 1');
      const field = within(goblin).getByLabelText('Damage or healing amount for Goblin 1');
      fireEvent.change(field, { target: { value: '2' } });
      fireEvent.click(within(goblin).getByRole('button', { name: 'Damage Goblin 1' }));
      expect(latest.participants[1].hp.current).toBe(5);
      expect(field).toHaveValue('');
    });

    it('focuses the empty field instead of applying anything', async () => {
      await renderView();
      const goblin = row('Goblin 1');
      fireEvent.click(within(goblin).getByRole('button', { name: 'Heal Goblin 1' }));
      expect(within(goblin).getByLabelText('Damage or healing amount for Goblin 1')).toHaveFocus();
      expect(latest.participants[1].hp.current).toBe(7);
    });

    it('makes Enter heal after the cross focused the field, until it loses focus', async () => {
      await renderView();
      const goblin = row('Goblin 1');
      const field = within(goblin).getByLabelText('Damage or healing amount for Goblin 1');
      const hp = within(goblin).getByLabelText('Goblin 1 current hit points');
      fireEvent.change(hp, { target: { value: '3' } });
      fireEvent.blur(hp);
      const damage = within(goblin).getByRole('button', { name: 'Damage Goblin 1' });
      const heal = within(goblin).getByRole('button', { name: 'Heal Goblin 1' });
      expect(damage).toHaveAttribute('aria-pressed', 'true');
      fireEvent.click(heal);
      // The button that Enter applies is marked.
      expect(heal).toHaveAttribute('aria-pressed', 'true');
      expect(damage).toHaveAttribute('aria-pressed', 'false');
      fireEvent.change(field, { target: { value: '2' } });
      fireEvent.keyDown(field, { key: 'Enter' });
      expect(latest.participants[1].hp.current).toBe(5);
      fireEvent.change(field, { target: { value: '1' } });
      fireEvent.keyDown(field, { key: 'Enter', shiftKey: true });
      expect(latest.participants[1].hp.current).toBe(4);
      // The sword keeps Enter on damage; so does leaving the field.
      fireEvent.click(within(goblin).getByRole('button', { name: 'Damage Goblin 1' }));
      fireEvent.change(field, { target: { value: '1' } });
      fireEvent.keyDown(field, { key: 'Enter' });
      expect(latest.participants[1].hp.current).toBe(3);
      fireEvent.click(within(goblin).getByRole('button', { name: 'Heal Goblin 1' }));
      fireEvent.blur(field);
      fireEvent.change(field, { target: { value: '1' } });
      fireEvent.keyDown(field, { key: 'Enter' });
      expect(latest.participants[1].hp.current).toBe(2);
    });

    it('heals with the cross and updates a synced sheet; Enter damages, Shift+Enter heals', async () => {
      await renderView();
      hit(row('Aria Windrunner'), 'Aria Windrunner', 'damage', '5');
      expect(ariaSheet().data.hitPoints.current).toBe(19);
      hit(row('Aria Windrunner'), 'Aria Windrunner', 'heal', '3');
      expect(ariaSheet().data.hitPoints.current).toBe(22);
      const field = within(row('Aria Windrunner')).getByLabelText('Damage or healing amount for Aria Windrunner');
      fireEvent.change(field, { target: { value: '4' } });
      fireEvent.keyDown(field, { key: 'Enter' });
      expect(ariaSheet().data.hitPoints.current).toBe(18);
      fireEvent.change(field, { target: { value: '1' } });
      fireEvent.keyDown(field, { key: 'Enter', shiftKey: true });
      expect(ariaSheet().data.hitPoints.current).toBe(19);
    });

    it('is hidden in read-only campaigns', async () => {
      await renderView('view', false);
      expect(screen.queryByRole('button', { name: 'Damage Wolf' })).not.toBeInTheDocument();
    });
  });

  it('writes live values of synced characters to their stat sheet', async () => {
    await renderView();
    const aria = row('Aria Windrunner');
    hit(aria, 'Aria Windrunner', 'damage', '5');
    expect(ariaSheet().data.hitPoints.current).toBe(19);
    expect(latest.participants[0].hp.current).toBe(19);

    startConcentration(aria, 'Aria Windrunner', "Hunter's Mark");
    expect(ariaSheet().data.concentration).toBe("Hunter's Mark");
  });

  it('shows changes made on the stat sheet', async () => {
    await renderView();
    const sheet = ariaSheet().data;
    act(() =>
      useDocuments
        .getState()
        .setText(ARIA, JSON.stringify({ ...sheet, hitPoints: { ...sheet.hitPoints, current: 3 } })),
    );
    expect(within(row('Aria Windrunner')).getByLabelText('Aria Windrunner current hit points')).toHaveValue('3');
  });

  it('rolls initiative through the dice popup and enters the result', async () => {
    await renderView();
    fireEvent.click(screen.getByRole('button', { name: 'Roll Wolf initiative: 1d20 + 2' }));
    const roller = useRoller.getState();
    expect(roller.resultTarget).toBe('Entered as initiative');
    expect(latest.participants.find((p) => p.id === 'wolf')?.initiative).toBe(roller.result?.total);
  });

  it('rolls missing initiative for everyone and sorts', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.999); // d20 = 20
    await renderView();
    fireEvent.click(screen.getByRole('button', { name: /Roll initiative/ }));
    vi.mocked(Math.random).mockRestore();
    expect(latest.participants.map((p) => p.id)).toEqual(['wolf', 'aria-windrunner', 'goblin-1', 'goblin-2']);
    // The turn stays with Aria.
    expect(latest.currentTurn).toBe(1);
  });

  it('adds and removes participants in view mode; reordering stays in edit mode', async () => {
    await renderView('view');
    expect(screen.queryByRole('button', { name: 'Move Wolf up' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Remove Wolf' }));
    expect(latest.participants.some((p) => p.name === 'Wolf')).toBe(false);

    // The plus button unfolds the card, which folds back after adding.
    expect(screen.queryByRole('region', { name: 'Add participants' })).not.toBeInTheDocument();
    const toggle = screen.getByRole('button', { name: 'Add participants' });
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(within(addCard()).getByRole('radio', { name: 'Ad hoc' }));
    fireEvent.change(screen.getByLabelText('Ad-hoc name'), { target: { value: 'Bandit' } });
    fireEvent.keyDown(screen.getByLabelText('Ad-hoc name'), { key: 'Enter' });
    await waitFor(() => expect(latest.participants.at(-1)).toMatchObject({ name: 'Bandit' }));
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('region', { name: 'Add participants' })).not.toBeInTheDocument();
  });

  it('edits and removes a participant from its right-click menu, only while the initiative can be changed', async () => {
    await renderView('view');
    fireEvent.contextMenu(row('Wolf'));
    const items = useMenuStore.getState().open!.items.flatMap((i) => (i === 'separator' ? [] : [i.label]));
    // Edit sits right above Remove.
    expect(items.slice(-2)).toEqual(['Edit', 'Remove from initiative']);
    const entry = useMenuStore
      .getState()
      .open!.items.find(
        (i): i is MenuItem => i !== 'separator' && !isSubmenu(i) && i.label === 'Remove from initiative',
      );
    act(() => entry!.onSelect());
    expect(latest.participants.some((p) => p.name === 'Wolf')).toBe(false);
    act(() => useMenuStore.setState({ open: null }));
    cleanup();

    await renderView('view', false);
    fireEvent.contextMenu(row('Aria'));
    const labels = (useMenuStore.getState().open?.items ?? []).flatMap((i) => (i === 'separator' ? [] : [i.label]));
    expect(labels).not.toContain('Remove from initiative');
    expect(labels).not.toContain('Edit');
  });

  it('has no drop field for files in the phone layout', async () => {
    useUi.setState({ phone: true });
    await renderView('view');
    fireEvent.click(screen.getByRole('button', { name: 'Add participants' }));
    fireEvent.click(within(addCard()).getByRole('radio', { name: 'From file' }));
    expect(within(addCard()).queryByLabelText('Drop a file here')).toBeNull();
    expect(within(addCard()).getByRole('combobox', { name: 'File path' })).toBeInTheDocument();
    useUi.setState({ phone: false });
  });

  it('adds ad-hoc participants and copies of creatures in edit mode', async () => {
    await renderView('edit');
    const open = () => fireEvent.click(screen.getByRole('button', { name: 'Add participants' }));
    open();
    fireEvent.click(within(addCard()).getByRole('radio', { name: 'Ad hoc' }));
    fireEvent.change(screen.getByLabelText('Ad-hoc name'), { target: { value: 'Wolf' } });
    fireEvent.click(within(addCard()).getByRole('button', { name: 'Add 1' }));
    await waitFor(() => expect(latest.participants.at(-1)).toMatchObject({ name: 'Wolf 2', initiative: null }));

    // From file: the path field suggests the campaign's stat sheets; the quantity applies to creatures.
    open();
    fireEvent.click(within(addCard()).getByRole('radio', { name: 'From file' }));
    const pathField = screen.getByRole('combobox', { name: 'File path' });
    fireEvent.change(pathField, { target: { value: 'goblin.json' } });
    await waitFor(() => expect(screen.getByRole('option', { name: /creatures\/goblin\.json/ })).toBeInTheDocument());
    fireEvent.keyDown(pathField, { key: 'Tab' });
    expect(pathField).toHaveValue('creatures/goblin.json');
    fireEvent.change(within(addCard()).getByLabelText('Quantity'), { target: { value: '2' } });
    fireEvent.click(within(addCard()).getByRole('button', { name: 'Add 2' }));
    await waitFor(() => expect(latest.participants.slice(-2).map((p) => p.name)).toEqual(['Goblin 3', 'Goblin 4']));

    fireEvent.click(screen.getByRole('button', { name: 'Remove Wolf 2' }));
    expect(latest.participants.some((p) => p.name === 'Wolf 2')).toBe(false);
  });

  it('rolls the concentration save right away with the popup setting', async () => {
    useSettings.setState({ concentrationPrompt: 'popup' });
    await renderView();
    const aria = () => row('Aria Windrunner');
    startConcentration(aria(), 'Aria Windrunner', "Hunter's Mark");
    hit(aria(), 'Aria Windrunner', 'damage', '22');

    // The dice roller opens right away and rolls the save.
    expect(useRoller.getState()).toMatchObject({
      open: true,
      label: 'Aria Windrunner · Concentration save',
      resultTarget: 'Concentration save, DC 11',
    });
    const total = useRoller.getState().result!.total;
    const passed = total >= 11;

    const check = within(aria()).getByRole('status', { name: 'Aria Windrunner concentration save' });
    expect(check).toHaveTextContent(`Save ${passed ? 'passed' : 'failed'} (${total} vs DC 11)`);
    // A reroll in the popup updates the result: force a failure (d20 = 1, Con +2).
    vi.spyOn(Math, 'random').mockReturnValue(0);
    act(() => useRoller.getState().reroll());
    vi.mocked(Math.random).mockRestore();
    expect(check).toHaveTextContent('Save failed (3 vs DC 11)');
    fireEvent.click(within(check).getByRole('button', { name: 'End concentration' }));
    expect(ariaSheet().data.concentration).toBeNull();
    expect(within(aria()).queryByRole('status')).not.toBeInTheDocument();
  });

  it('checks concentration only once typed hit points are set, not for the digits on the way', async () => {
    await renderView();
    startConcentration(row('Wolf'), 'Wolf', 'Bless');
    const hp = within(row('Wolf')).getByLabelText('Wolf current hit points');
    // Typing 10 over 11 passes through 1 first.
    fireEvent.change(hp, { target: { value: '1' } });
    fireEvent.change(hp, { target: { value: '10' } });
    expect(within(row('Wolf')).queryByRole('status')).not.toBeInTheDocument();
    expect(latest.participants.find((p) => p.name === 'Wolf')?.hp.current).toBe(11);
    fireEvent.keyDown(hp, { key: 'Enter' });
    expect(latest.participants.find((p) => p.name === 'Wolf')?.hp.current).toBe(10);
    expect(within(row('Wolf')).getByRole('status', { name: 'Wolf concentration save' })).toHaveTextContent(
      'Took 1 damage',
    );
  });

  it('shows a hint instead of the popup, or nothing, depending on the setting', async () => {
    expect(defaultSettings.concentrationPrompt).toBe('hint');
    await renderView();
    const damageWolf = (amount: string) => {
      hit(row('Wolf'), 'Wolf', 'damage', amount);
    };
    startConcentration(row('Wolf'), 'Wolf', 'Bless');
    damageWolf('3');
    expect(useRoller.getState().open).toBe(false);
    const hint = within(row('Wolf')).getByRole('status', { name: 'Wolf concentration save' });
    expect(hint).toHaveClass('concentration-check--flashy');
    expect(hint).toHaveTextContent('Took 3 damage: concentration save DC 10');
    fireEvent.click(within(hint).getByRole('button', { name: 'Dismiss Wolf concentration save' }));
    expect(within(row('Wolf')).queryByRole('status')).not.toBeInTheDocument();

    act(() => useSettings.setState({ concentrationPrompt: 'off' }));
    damageWolf('3');
    expect(within(row('Wolf')).queryByRole('status')).not.toBeInTheDocument();
  });

  /** Drops Aria to 0 HP while concentrating on Hunter's Mark. */
  const downAria = () => {
    const aria = row('Aria Windrunner');
    startConcentration(aria, 'Aria Windrunner', "Hunter's Mark");
    hit(aria, 'Aria Windrunner', 'damage', '30');
  };
  const failDeathSave = (n: number) =>
    fireEvent.click(within(row('Aria Windrunner')).getByRole('button', { name: `Aria Windrunner Failures ${n}` }));

  it('shows death saves of downed characters and keeps them on the sheet', async () => {
    await renderView();
    expect(within(row('Aria Windrunner')).queryByText('Death saves')).not.toBeInTheDocument();
    downAria();
    expect(row('Aria Windrunner')).toHaveAccessibleName('Aria Windrunner, current turn, down');
    expect(within(row('Aria Windrunner')).getByText('Death saves')).toBeInTheDocument();
    failDeathSave(2);
    expect(ariaSheet().data.deathSaves).toEqual({ successes: 0, failures: 2 });
    expect(latest.participants[0].deathSaves).toEqual({ successes: 0, failures: 2 });

    // Healing above 0 resets them and hides the track.
    hit(row('Aria Windrunner'), 'Aria Windrunner', 'heal', '5');
    expect(ariaSheet().data.deathSaves).toEqual({ successes: 0, failures: 0 });
    expect(within(row('Aria Windrunner')).queryByText('Death saves')).not.toBeInTheDocument();
    // Back above 0 HP: the end-concentration reminder is gone too.
    expect(within(row('Aria Windrunner')).queryByRole('status')).not.toBeInTheDocument();

    // Creatures and ad-hoc participants have no death saves.
    hit(row('Wolf'), 'Wolf', 'damage', '99');
    expect(within(row('Wolf')).queryByText('Death saves')).not.toBeInTheDocument();
  });

  it('reminds to end concentration when a concentrating character goes down or dies', async () => {
    await renderView();
    downAria();
    expect(useRoller.getState().open).toBe(false);
    const down = within(row('Aria Windrunner')).getByRole('status', { name: 'Aria Windrunner concentration reminder' });
    expect(down).toHaveTextContent("Aria Windrunner is down but still concentrating on Hunter's Mark");
    fireEvent.click(within(down).getByRole('button', { name: 'Dismiss Aria Windrunner concentration reminder' }));
    failDeathSave(3);
    expect(row('Aria Windrunner')).toHaveAccessibleName('Aria Windrunner, current turn, dead');
    const hint = within(row('Aria Windrunner')).getByRole('status', { name: 'Aria Windrunner concentration reminder' });
    expect(hint).toHaveClass('concentration-check--flashy');
    expect(hint).toHaveTextContent("Aria Windrunner is dead but still concentrating on Hunter's Mark");
    expect(useRoller.getState().open).toBe(false);
    fireEvent.click(within(hint).getByRole('button', { name: 'End concentration' }));
    expect(ariaSheet().data.concentration).toBeNull();
    expect(within(row('Aria Windrunner')).queryByRole('status')).not.toBeInTheDocument();
  });

  it('asks in a popup to end concentration of a downed or dead character with the popup setting', async () => {
    useSettings.setState({ concentrationPrompt: 'popup' });
    await renderView();
    downAria();
    expect(useRoller.getState().open).toBe(false);
    expect(useConfirmStore.getState().request).toMatchObject({ title: 'Aria Windrunner is down' });
    await act(async () => useConfirmStore.getState().request!.resolve(false));
    failDeathSave(3);
    const request = useConfirmStore.getState().request;
    expect(request).toMatchObject({ title: 'Aria Windrunner is dead', confirmLabel: 'End concentration' });
    await act(async () => request!.resolve(true));
    await waitFor(() => expect(ariaSheet().data.concentration).toBeNull());
    expect(ariaSheet().data.deathSaves).toEqual({ successes: 0, failures: 3 });
    expect(latest.participants[0].concentration).toBeNull();
  });

  const nextTurns = (n: number) => {
    for (let i = 0; i < n; i++) fireEvent.click(screen.getByRole('button', { name: /Next turn/ }));
  };
  const damage = (name: string, amount: string) => {
    hit(row(name), `${name}`, 'damage', amount);
  };

  it('asks a dying character for a death save on their turn', async () => {
    await renderView();
    damage('Aria Windrunner', '24');
    nextTurns(3);
    const hint = within(row('Aria Windrunner')).getByRole('status', { name: 'Aria Windrunner death save' });
    expect(hint).toHaveClass('concentration-check--flashy');
    expect(useRoller.getState().open).toBe(false);

    // A roll of 7 is a failure; a reroll in the popup replaces it instead of adding another.
    vi.spyOn(Math, 'random').mockReturnValue(0.3);
    fireEvent.click(within(hint).getByRole('button', { name: /Roll Aria Windrunner death save/ }));
    expect(useRoller.getState().resultTarget).toBe('Death save: 10 or higher succeeds');
    expect(hint).toHaveTextContent('Death save 7: failure');
    expect(ariaSheet().data.deathSaves).toEqual({ successes: 0, failures: 1 });
    vi.mocked(Math.random).mockReturnValue(0.99);
    act(() => useRoller.getState().reroll());
    vi.mocked(Math.random).mockRestore();
    expect(hint).toHaveTextContent('Death save 20: natural 20, regains 1 hit point');
    expect(ariaSheet().data.deathSaves).toEqual({ successes: 0, failures: 0 });
    expect(ariaSheet().data.hitPoints.current).toBe(1);
  });

  it('opens the dice roller for the death save with the popup setting, and skips it when off', async () => {
    useSettings.setState({ deathSavePrompt: 'popup' });
    await renderView();
    damage('Aria Windrunner', '24');
    nextTurns(3);
    expect(useRoller.getState()).toMatchObject({ open: true, label: 'Aria Windrunner · Death save' });
    act(() => useRoller.getState().close());
    act(() => useSettings.setState({ deathSavePrompt: 'off' }));
    nextTurns(3);
    expect(useRoller.getState().open).toBe(false);
    expect(within(row('Aria Windrunner')).queryByRole('status', { name: /death save/ })).not.toBeInTheDocument();
  });

  const damageHint = () =>
    within(row('Aria Windrunner')).getByRole('status', { name: 'Aria Windrunner death save failures from damage' });

  it('proposes death save failures for damage at 0 HP as a hint', async () => {
    await renderView();
    damage('Aria Windrunner', '24');
    damage('Aria Windrunner', '5');
    expect(ariaSheet().data.deathSaves).toEqual({ successes: 0, failures: 0 });
    expect(damageHint()).toHaveTextContent('Took 5 damage at 0 HP: 1 failed death save');
    // A second hit adds up before marking.
    damage('Aria Windrunner', '3');
    expect(damageHint()).toHaveTextContent('Took 8 damage at 0 HP: 2 failed death saves');
    fireEvent.click(within(damageHint()).getByRole('button', { name: 'Mark failures' }));
    expect(ariaSheet().data.deathSaves).toEqual({ successes: 0, failures: 2 });
    expect(within(row('Aria Windrunner')).queryByRole('status', { name: /from damage/ })).not.toBeInTheDocument();

    damage('Aria Windrunner', '28');
    expect(damageHint()).toHaveTextContent('Took 28 damage at 0 HP: 1 failed death save, Aria Windrunner dies');
    fireEvent.click(within(damageHint()).getByRole('button', { name: 'Mark as dead' }));
    expect(ariaSheet().data.deathSaves).toEqual({ successes: 0, failures: 3 });
    expect(row('Aria Windrunner')).toHaveAccessibleName('Aria Windrunner, current turn, dead');
  });

  it('proposes death by massive damage as a hint, and dismissing marks nothing', async () => {
    await renderView();
    damage('Aria Windrunner', '52');
    expect(damageHint()).toHaveTextContent('Massive damage (52): Aria Windrunner dies outright');
    fireEvent.click(within(damageHint()).getByRole('button', { name: 'Dismiss Aria Windrunner death save failures' }));
    expect(ariaSheet().data.deathSaves).toEqual({ successes: 0, failures: 0 });
  });

  it('marks death save failures from damage right away with the popup setting, and not at all when off', async () => {
    useSettings.setState({ deathSavePrompt: 'popup' });
    await renderView();
    damage('Aria Windrunner', '24');
    damage('Aria Windrunner', '5');
    expect(ariaSheet().data.deathSaves).toEqual({ successes: 0, failures: 1 });
    damage('Aria Windrunner', '28');
    expect(ariaSheet().data.deathSaves).toEqual({ successes: 0, failures: 3 });
    expect(within(row('Aria Windrunner')).queryByRole('status', { name: /from damage/ })).not.toBeInTheDocument();
  });

  it('leaves death saves alone for damage with the setting off', async () => {
    useSettings.setState({ deathSavePrompt: 'off' });
    await renderView();
    damage('Aria Windrunner', '52');
    expect(ariaSheet().data.deathSaves).toEqual({ successes: 0, failures: 0 });
    expect(within(row('Aria Windrunner')).queryByRole('status', { name: /from damage/ })).not.toBeInTheDocument();
  });

  it('counts status effect durations down with each round', async () => {
    await renderView();
    const wolf = () => row('Wolf');
    // The input hides behind the flask button until pressed.
    expect(within(wolf()).queryByLabelText('Add to wolf status effects')).toBeNull();
    fireEvent.click(within(wolf()).getByRole('button', { name: 'Add a status effect to Wolf' }));
    fireEvent.change(within(wolf()).getByLabelText('Add to wolf status effects'), { target: { value: 'Bless' } });
    fireEvent.keyDown(within(wolf()).getByLabelText('Add to wolf status effects'), { key: 'Enter' });
    const rounds = () => within(wolf()).getByLabelText('Wolf Bless rounds left');
    expect(rounds()).toHaveValue('');
    fireEvent.change(rounds(), { target: { value: '1' } });
    expect(latest.participants.at(-1)?.effectRounds).toEqual({ Bless: 1 });
    nextTurns(3);
    expect(rounds()).toHaveValue('0');
    expect(within(wolf()).getByText('expired')).toBeInTheDocument();
    fireEvent.click(within(wolf()).getByRole('button', { name: 'Remove Bless' }));
    expect(latest.participants.at(-1)?.effectRounds).toBeUndefined();
  });

  it('keeps durations of synced participants on the sheet and counts them there', async () => {
    await renderView();
    const aria = () => row('Aria Windrunner');
    fireEvent.click(within(aria()).getByRole('button', { name: 'Add a status effect to Aria Windrunner' }));
    const input = within(aria()).getByLabelText('Add to aria windrunner status effects');
    fireEvent.change(input, { target: { value: 'Bless' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() => expect(ariaSheet().data.statusEffects).toContain('Bless'));
    fireEvent.change(within(aria()).getByLabelText('Aria Windrunner Bless rounds left'), { target: { value: '2' } });
    await waitFor(() => expect(ariaSheet().data.effectRounds).toEqual({ Bless: 2 }));
    // A full round (three turns) later one round is left; back to the previous round restores it.
    nextTurns(3);
    await waitFor(() => expect(ariaSheet().data.effectRounds).toEqual({ Bless: 1 }));
    fireEvent.click(screen.getByRole('button', { name: /^Previous/ }));
    await waitFor(() => expect(ariaSheet().data.effectRounds).toEqual({ Bless: 2 }));
    // The round set by hand counts too.
    fireEvent.change(screen.getByRole('textbox', { name: 'Round' }), { target: { value: '4' } });
    await waitFor(() => expect(ariaSheet().data.effectRounds).toEqual({ Bless: -1 }));
    expect(within(aria()).getByText('expired')).toBeInTheDocument();
  });

  it('adds stat sheets dragged from the sidebar, in view mode too', async () => {
    await renderView('view');
    const view = screen.getByRole('list', { name: 'Turn order' }).closest('.initiative') as HTMLElement;
    const dataTransfer = { types: [DRAG_TYPE], getData: () => 'creatures/goblin.json', dropEffect: 'none' };
    fireEvent.dragOver(view, { dataTransfer });
    expect(view).toHaveClass('initiative--drop');
    fireEvent.drop(view, { dataTransfer });
    await waitFor(() => expect(latest.participants.at(-1)?.name).toBe('Goblin 3'));
    expect(view).not.toHaveClass('initiative--drop');
  });

  it('adds every member of a dropped party', async () => {
    await useCampaign
      .getState()
      .fs!.writeText(
        'parties/p.json',
        JSON.stringify({ type: 'party', version: 1, name: 'P', members: [ARIA, 'creatures/goblin.json'] }),
      );
    await renderView('view');
    const before = latest.participants.length;
    const view = screen.getByRole('list', { name: 'Turn order' }).closest('.initiative') as HTMLElement;
    fireEvent.drop(view, { dataTransfer: { types: [DRAG_TYPE], getData: () => 'parties/p.json', dropEffect: 'none' } });
    await waitFor(() => expect(latest.participants.length).toBe(before + 2));
    expect(latest.participants.at(-1)?.name).toBe('Goblin 3');
  });

  it('adds a whole party from the stat sheet list', async () => {
    const party = { type: 'party', version: 1, name: 'Heroes', members: [ARIA, 'creatures/goblin.json'] };
    await useCampaign
      .getState()
      .openFs(new MemoryFs('Test', { ...exampleFiles, 'parties/heroes.json': JSON.stringify(party) }), 'folder');
    await renderView('view');
    const before = latest.participants.length;
    fireEvent.click(screen.getByRole('button', { name: 'Add participants' }));
    fireEvent.click(within(addCard()).getByRole('radio', { name: 'From file' }));
    const pathField = screen.getByRole('combobox', { name: 'File path' });
    fireEvent.change(pathField, { target: { value: 'heroes' } });
    await waitFor(() => expect(screen.getByRole('option', { name: /party, all members/ })).toBeInTheDocument());
    fireEvent.keyDown(pathField, { key: 'Tab' });
    fireEvent.click(within(addCard()).getByRole('button', { name: 'Add 1' }));
    await waitFor(() => expect(latest.participants.length).toBe(before + 2));
    expect(latest.participants.slice(-2).map((p) => p.name)).toEqual(['Aria Windrunner 2', 'Goblin 3']);
  });

  it('marks Next turn with its N shortcut', async () => {
    await renderView('view');
    const next = screen.getByRole('button', { name: /Next turn/ });
    expect(next).toHaveAttribute('data-shortcut', 'next-turn');
    expect(next).toHaveAttribute('title', 'Next turn (N)');
  });

  it('is fully read-only in a read-only campaign', async () => {
    await renderView('edit', false);
    expect(screen.queryByRole('button', { name: /Next turn/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Damage Wolf' })).not.toBeInTheDocument();
  });

  describe('resource panel', () => {
    const panel = (name: string) => screen.getByRole('region', { name: `${name} resources` });

    it('unfolds below the button bar from the expand arrow', async () => {
      await renderView();
      fireEvent.click(screen.getByRole('button', { name: 'Show Aria Windrunner resources' }));
      expect(panel('Aria Windrunner')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Hide Aria Windrunner resources' })).toHaveAttribute(
        'aria-expanded',
        'true',
      );
      fireEvent.click(screen.getByRole('button', { name: 'Show Wolf resources' }));
      expect(within(panel('Wolf')).getByText(/come from a linked stat sheet/)).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Hide Wolf resources' }));
      expect(screen.queryByRole('region', { name: 'Wolf resources' })).not.toBeInTheDocument();
      // The remove button sits in the same bar, left of the expand arrow.
      const bar = screen.getByRole('toolbar', { name: 'Aria Windrunner tools' });
      expect(within(bar).getByRole('button', { name: 'Remove Aria Windrunner' })).toBeInTheDocument();
    });

    it('folds back when the user clicks elsewhere or presses Escape', async () => {
      await renderView();
      fireEvent.click(screen.getByRole('button', { name: 'Show Aria Windrunner resources' }));
      // A press inside the panel keeps it open.
      fireEvent.pointerDown(panel('Aria Windrunner'));
      expect(panel('Aria Windrunner')).toBeInTheDocument();
      fireEvent.pointerDown(document.body);
      expect(screen.queryByRole('region', { name: 'Aria Windrunner resources' })).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Show Aria Windrunner resources' }));
      fireEvent.keyDown(document, { key: 'Escape' });
      expect(screen.queryByRole('region', { name: 'Aria Windrunner resources' })).not.toBeInTheDocument();
    });

    it('marks per-turn resources and resets them when the turn starts', async () => {
      await renderView();
      fireEvent.click(screen.getByRole('button', { name: 'Show Aria Windrunner resources' }));
      fireEvent.click(screen.getByRole('button', { name: "Use Aria Windrunner's bonus action" }));
      fireEvent.click(screen.getByRole('button', { name: "Use Aria Windrunner's reaction" }));
      fireEvent.change(screen.getByLabelText('Aria Windrunner movement left'), { target: { value: '10' } });
      fireEvent.blur(screen.getByLabelText('Aria Windrunner movement left'));
      expect(latest.participants[0].turnUsed).toEqual({ bonusAction: true, reaction: true, movement: 20 });
      expect(screen.getByRole('button', { name: "Restore Aria Windrunner's reaction" })).toHaveAttribute(
        'aria-pressed',
        'true',
      );

      // Other participants' turns leave Aria's resources alone; her own turn brings them back.
      const next = screen.getByRole('button', { name: /Next turn/ });
      for (let i = 0; i < 2; i++) fireEvent.click(next);
      expect(latest.participants[0].turnUsed).toBeDefined();
      fireEvent.click(next);
      expect(latest.participants[0].turnUsed).toBeUndefined();
      expect(screen.getByLabelText('Aria Windrunner movement left')).toHaveValue('30');
    });

    it('uses spell slots on the synced sheet', async () => {
      await renderView();
      fireEvent.click(screen.getByRole('button', { name: 'Show Aria Windrunner resources' }));
      fireEvent.click(screen.getAllByRole('button', { name: 'Use a level 1 slot of Aria Windrunner' })[0]);
      expect(ariaSheet().data.spellcasting!.slots[0].used).toBe(1);
      expect(within(panel('Aria Windrunner')).getByRole('group', { name: /Level 1 slots: 2 of 3 left/ })).toBeVisible();
    });

    it('is read-only in a read-only campaign', async () => {
      await renderView('view', false);
      fireEvent.click(screen.getByRole('button', { name: 'Show Aria Windrunner resources' }));
      expect(within(panel('Aria Windrunner')).getByText('Reaction')).toBeInTheDocument();
      expect(within(panel('Aria Windrunner')).queryByRole('button', { name: /Use/ })).not.toBeInTheDocument();
    });
  });
});

describe('InitiativeView notes', () => {
  it('shows a notes panel last, in view and edit mode, unless switched off', async () => {
    useSettings.setState({ showNotes: true });
    await renderView('view');
    expect(screen.getByRole('button', { name: 'Enlarge notes' })).toBeInTheDocument();
    expect(document.querySelector('.initiative')?.lastElementChild).toBe(document.querySelector('.sheet__notes'));
  });

  it('hides the notes panel with the setting', async () => {
    useSettings.setState({ showNotes: false });
    await renderView('edit');
    expect(screen.queryByRole('button', { name: 'Enlarge notes' })).toBeNull();
  });
});
