import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { EditorView } from '@codemirror/view';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MenuHost } from '../../app/menu/MenuHost';
import { useMenuStore } from '../../app/menu/menuStore';
import { StatSheetView } from './StatSheetView';
import { parseDataFile } from '../../types/dataFile';
import { exampleFiles } from '../campaign/example';
import type { StatSheet } from '../../types/statSheet';
import { useRoller } from '../dice/rollerStore';
import { defaultSettings, useSettings } from '../settings/settingsStore';
import { DRAG_TYPE } from '../campaign/actions';
import { useSpellLibrary } from '../library/spellLibrary';
import { globalLink } from '../spell-list/spellLinks';

const aria = (() => {
  const parsed = parseDataFile(exampleFiles['characters/aria-windrunner.json']);
  if (parsed.status !== 'valid') throw new Error('example is invalid');
  return parsed.data as StatSheet;
})();

function renderSheet(mode: 'edit' | 'view', sheet: StatSheet = aria, writable = true) {
  const onChange = vi.fn();
  render(
    <>
      <StatSheetView
        path="characters/aria-windrunner.json"
        sheet={sheet}
        mode={mode}
        writable={writable}
        onChange={onChange}
      />
      <MenuHost />
    </>,
  );
  return onChange;
}

beforeEach(() => useSettings.setState({ ...defaultSettings, diceAnimation: false }));
afterEach(() => act(() => useRoller.getState().close()));

describe('StatSheetView', () => {
  it('shows the initial letter when there is no portrait, and the ability modifiers', () => {
    renderSheet('view');
    expect(screen.getByRole('heading', { name: 'Aria Windrunner' })).toBeInTheDocument();
    expect(screen.getByText('A')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Roll Dexterity check: 1d20 + 3' })).toHaveTextContent('+3');
  });

  it('drags the sheet by its name, like its file', () => {
    renderSheet('view');
    const data: Record<string, string> = {};
    fireEvent.dragStart(screen.getByRole('heading', { name: 'Aria Windrunner' }), {
      dataTransfer: { setData: (type: string, value: string) => (data[type] = value), effectAllowed: 'none' },
    });
    expect(data[DRAG_TYPE]).toBe('characters/aria-windrunner.json');
  });

  it('opens the dice popup with the roll and a caption when a value is clicked', () => {
    renderSheet('view');
    // Dex 17 (+3) + proficiency 2 = +5
    fireEvent.click(screen.getByRole('button', { name: 'Roll Stealth: 1d20 + 5' }));
    const roller = useRoller.getState();
    expect(roller.open).toBe(true);
    expect(roller.dice).toEqual({ groups: [{ count: 1, sides: 20 }], modifier: 5 });
    expect(roller.label).toBe('Aria Windrunner · Stealth');

    fireEvent.click(screen.getByRole('button', { name: 'Roll Longbow damage: 1d8 + 3' }));
    expect(useRoller.getState().dice).toEqual({ groups: [{ count: 1, sides: 8 }], modifier: 3 });
  });

  it('locks everything but live values in view mode', () => {
    const onChange = renderSheet('view');
    expect(screen.queryByLabelText('Strength score')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Maximum hit points')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Decrease Current hit points' }));
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ hitPoints: { current: 23, max: 28, temp: 0 } }),
    );
    fireEvent.change(screen.getByLabelText('Concentrating on'), { target: { value: 'Hunter’s Mark' } });
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ concentration: 'Hunter’s Mark' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add a status effect' }));
    const input = screen.getByLabelText('Add to status effects');
    expect(input).toHaveFocus();
    fireEvent.change(input, { target: { value: 'Poisoned' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ statusEffects: ['Poisoned'] }));
  });

  it('shows and edits status effect durations, and drops them with the effect', () => {
    const onChange = renderSheet('view', {
      ...aria,
      statusEffects: ['Bless', 'Hex'],
      effectRounds: { Bless: 3, Hex: -1 },
    });
    expect(screen.getByLabelText('Bless rounds left')).toHaveValue('3');
    expect(screen.getByLabelText('Hex rounds left')).toHaveValue('0');
    expect(screen.getByText('expired')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Bless rounds left'), { target: { value: '' } });
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ effectRounds: { Hex: -1 } }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove Hex' }));
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ statusEffects: ['Bless'], effectRounds: { Bless: 3 } }),
    );
  });

  it('changes scores with the arrows or by typing in edit mode', () => {
    const onChange = renderSheet('edit');
    fireEvent.click(screen.getByRole('button', { name: 'Increase Strength score' }));
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ abilities: { ...aria.abilities, str: 13 } }));
    fireEvent.change(screen.getByLabelText('Wisdom score'), { target: { value: '18' } });
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ abilities: { ...aria.abilities, wis: 18 } }));
    fireEvent.keyDown(screen.getByLabelText('Armor Class'), { key: 'ArrowUp' });
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ armorClass: 16 }));
  });

  it('cycles skill proficiency and edits text in edit mode', () => {
    const onChange = renderSheet('edit');
    fireEvent.click(screen.getByRole('button', { name: 'Stealth proficiency: proficient' }));
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ skills: { perception: 1, stealth: 2, survival: 2 } }),
    );
    // The name is a heading until it is clicked, then an input in its place.
    fireEvent.click(screen.getByRole('heading', { level: 2, name: aria.name }));
    fireEvent.change(screen.getByLabelText('Sheet name'), { target: { value: 'Aria' } });
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ name: 'Aria' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add attack/healing' }));
    expect(onChange.mock.lastCall![0].attacks).toHaveLength(3);
  });

  it('turns an attack into a healing action: no to-hit, no damage type, green roll', () => {
    const onChange = renderSheet('edit', {
      ...aria,
      attacks: [{ name: 'Cure', toHit: 3, damage: '2d8+2', damageType: 'radiant' }],
    });
    fireEvent.click(screen.getByRole('button', { name: 'Cure is a healing action' }));
    expect(onChange.mock.lastCall![0].attacks[0]).toEqual({ name: 'Cure', damage: '2d8+2', healing: true });
  });

  it('adds proficiencies and languages through the inline plus chip in view mode', () => {
    const onChange = renderSheet('view');
    fireEvent.click(screen.getByRole('button', { name: 'Add to proficiencies' }));
    const input = screen.getByRole('textbox', { name: 'Add to proficiencies' });
    fireEvent.change(input, { target: { value: 'Elvish' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ proficiencies: [...aria.proficiencies, 'Elvish'] }),
    );
    // Escape cancels and brings the plus back.
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Add to proficiencies' }), { key: 'Escape' });
    expect(screen.getByRole('button', { name: 'Add to proficiencies' })).toBeInTheDocument();
  });

  it('reorders proficiencies by dragging a chip onto another and copies chips dragged in from another sheet', () => {
    const onChange = renderSheet('view');
    const list = screen.getByRole('list', { name: 'Proficiencies' });
    const chips = Array.from(list.querySelectorAll<HTMLElement>('li.tag'));
    expect(chips.length).toBeGreaterThan(1);
    const first = chips[0].textContent!;
    const store: Record<string, string> = {};
    const dataTransfer = {
      types: ['application/x-dungeon-manager-tag'],
      setData: (t: string, v: string) => (store[t] = v),
      getData: (t: string) => store[t] ?? '',
      effectAllowed: '',
      dropEffect: '',
    };
    fireEvent.dragStart(chips[0], { dataTransfer });
    // Dropped on the list itself (not on a chip) it goes to the end.
    fireEvent.dragOver(list, { dataTransfer });
    fireEvent.drop(list, { dataTransfer });
    const next = onChange.mock.lastCall![0].proficiencies as string[];
    expect(next[next.length - 1]).toBe(first);
    expect(next).toHaveLength(aria.proficiencies.length);
  });

  it('outlines the sections that take what is dragged over the body, and drops it into its own section', () => {
    const onChange = renderSheet('view');
    const store: Record<string, string> = {
      'application/x-dungeon-manager-feature': JSON.stringify({
        file: '',
        feature: { name: 'Keen Senses', description: 'x' },
      }),
    };
    const dataTransfer = {
      types: Object.keys(store),
      setData: () => {},
      getData: (t: string) => store[t] ?? '',
      effectAllowed: '',
      dropEffect: '',
    };
    const card = screen.getByRole('region', { name: 'Saving Throws' });
    const sheet = card.closest('.sheet')!;
    fireEvent.dragOver(card, { dataTransfer });
    expect(sheet.getAttribute('data-drag-kinds')).toBe('feature');
    expect(screen.getByRole('region', { name: 'Features & Traits' }).getAttribute('data-accepts')).toContain('feature');
    fireEvent.drop(card, { dataTransfer });
    expect(onChange.mock.lastCall![0].features.at(-1).name).toBe('Keen Senses');
    expect(sheet.hasAttribute('data-drag-kinds')).toBe(false);
  });

  it('clears the outline of a section when public content dropped on it is handled by the sheet', async () => {
    renderSheet('view');
    useSettings.setState({ srdDrop: 'card' });
    const entry = { name: 'Keen Senses', description: 'x' };
    const store: Record<string, string> = {
      'application/x-dungeon-manager-srd': JSON.stringify({ kind: 'features', entry }),
      'application/x-dungeon-manager-feature': JSON.stringify({ file: '', feature: entry }),
    };
    const dataTransfer = { types: Object.keys(store), getData: (t: string) => store[t] ?? '', dropEffect: '' };
    const features = screen.getByRole('region', { name: 'Features & Traits' });
    fireEvent.dragOver(features, { dataTransfer });
    expect(features.className).toContain('card--drop');
    fireEvent.drop(features, { dataTransfer });
    await waitFor(() => expect(features.className).not.toContain('card--drop'));
  });

  it('allows no changes at all in a read-only campaign', () => {
    renderSheet('edit', aria, false);
    expect(screen.queryAllByRole('textbox')).toHaveLength(0);
  });

  it('tracks spell slots in view mode', () => {
    const caster: StatSheet = {
      ...aria,
      spellcasting: {
        ability: 'wis',
        slots: [{ level: 1, max: 3, used: 1 }],
        spells: [{ name: 'Cure Wounds', level: 1, damage: '1d8+2' }],
      },
    };
    const onChange = renderSheet('view', caster);
    const card = within(screen.getByRole('region', { name: 'Spellcasting' }));
    expect(card.getByText('Save DC').nextSibling).toHaveTextContent('12'); // 8 + 2 + 2
    fireEvent.click(screen.getAllByRole('button', { name: 'Use a level 1 slot' })[0]);
    expect(onChange.mock.lastCall![0].spellcasting.slots[0].used).toBe(2);
    expect(screen.getByRole('button', { name: 'Roll Cure Wounds: 1d8 + 2' })).toBeInTheDocument();
  });

  it('tracks inspiration, death saves, coins and item quantities in view mode', () => {
    const down: StatSheet = {
      ...aria,
      hitPoints: { current: 0, max: 28, temp: 0 },
      deathSaves: { successes: 1, failures: 0 },
    };
    const onChange = renderSheet('view', down);
    fireEvent.click(screen.getByRole('button', { name: 'Inspiration' }));
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ inspiration: true }));
    fireEvent.click(screen.getByRole('button', { name: 'Failures 2' }));
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ deathSaves: { successes: 1, failures: 2 } }));
    fireEvent.click(screen.getByRole('button', { name: 'Successes 1' }));
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ deathSaves: { successes: 0, failures: 0 } }));
    fireEvent.click(screen.getByRole('button', { name: 'Increase Gold pieces' }));
    expect(onChange.mock.lastCall![0].currency).toEqual({ cp: 0, sp: 12, ep: 0, gp: 36, pp: 0 });
    fireEvent.click(screen.getByRole('button', { name: 'Decrease Arrows quantity' }));
    expect(onChange.mock.lastCall![0].equipment[0]).toEqual({ name: 'Arrows', quantity: 19 });
    // Healing above 0 resets the death saves.
    fireEvent.click(screen.getByRole('button', { name: 'Increase Current hit points' }));
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        hitPoints: { current: 1, max: 28, temp: 0 },
        deathSaves: { successes: 0, failures: 0 },
      }),
    );
  });

  it('hides the proficiency tile for creatures without a proficiency bonus', () => {
    const goblin: StatSheet = {
      ...aria,
      kind: 'creature',
      classes: undefined,
      challengeRating: '1/4',
      proficiencyBonus: undefined,
      deathSaves: undefined,
      inspiration: undefined,
    };
    renderSheet('view', goblin);
    expect(screen.queryByText('Proficiency')).not.toBeInTheDocument();
    expect(screen.queryByText('Death saves')).not.toBeInTheDocument();
    expect(screen.queryByText('Inspiration')).not.toBeInTheDocument();
    // Creatures hide un-set skills by default (Settings).
    expect(within(screen.getByRole('region', { name: 'Skills' })).getAllByRole('listitem')).toHaveLength(3);
    // Still derived from the CR for the rolls: Dex +3, proficiency +2.
    expect(screen.getByRole('button', { name: 'Roll Stealth: 1d20 + 5' })).toBeInTheDocument();
  });

  it('shows hit dice and XP for characters only, in both modes', () => {
    const goblin: StatSheet = { ...aria, kind: 'creature', challengeRating: '1/4', hitDice: '2d6' };
    for (const mode of ['view', 'edit'] as const) {
      const { unmount } = render(
        <StatSheetView path="a.json" sheet={goblin} mode={mode} writable onChange={() => undefined} />,
      );
      expect(screen.queryByText('Hit Dice')).not.toBeInTheDocument();
      expect(screen.queryByText('XP')).not.toBeInTheDocument();
      unmount();
    }
    renderSheet('view');
    expect(screen.getByText('Hit Dice')).toBeInTheDocument();
    expect(screen.getByText('XP')).toBeInTheDocument();
  });

  it('shows the proficiency tile for creatures only in edit mode, where it can be cleared', () => {
    const ogre: StatSheet = { ...aria, kind: 'creature', challengeRating: '2', proficiencyBonus: 3 };
    const { unmount } = render(
      <StatSheetView path="a.json" sheet={ogre} mode="view" writable onChange={() => undefined} />,
    );
    expect(screen.queryByText('Proficiency')).not.toBeInTheDocument();
    unmount();
    const onChange = renderSheet('edit', ogre);
    expect(screen.getByLabelText('Proficiency bonus')).toHaveValue('3');
    fireEvent.click(screen.getByRole('button', { name: 'Auto' }));
    expect(onChange.mock.lastCall![0].proficiencyBonus).toBeUndefined();
  });

  it('hides un-set saving throws and skills by sheet choice or by the setting', () => {
    renderSheet('view', { ...aria, showUnsetProficiencies: false });
    const saves = within(screen.getByRole('region', { name: 'Saving Throws' }));
    expect(saves.getAllByRole('listitem')).toHaveLength(2);
    expect(within(screen.getByRole('region', { name: 'Skills' })).getAllByRole('listitem')).toHaveLength(3);
  });

  it('falls back to the setting and offers the choice in edit mode', () => {
    useSettings.setState({ showUnsetForCharacters: false });
    const { unmount } = render(
      <StatSheetView path="a.json" sheet={aria} mode="view" writable onChange={() => undefined} />,
    );
    expect(within(screen.getByRole('region', { name: 'Skills' })).getAllByRole('listitem')).toHaveLength(3);
    unmount();
    const onChange = renderSheet('edit');
    expect(within(screen.getByRole('region', { name: 'Skills' })).getAllByRole('listitem')).toHaveLength(18);
    fireEvent.change(screen.getByLabelText('Un-set proficiencies in view mode'), { target: { value: 'show' } });
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ showUnsetProficiencies: true }));
  });

  it('lets a character override the proficiency value of one skill', () => {
    const onChange = renderSheet('edit');
    const field = screen.getByLabelText('Acrobatics manual proficiency value');
    expect(field).toHaveValue('');
    fireEvent.change(field, { target: { value: '1' } });
    expect(onChange.mock.lastCall![0].skillOverrides).toEqual({ acrobatics: 1 });
  });

  it('shows and resets a manual skill value', () => {
    const sheet: StatSheet = { ...aria, skillOverrides: { stealth: 1 } };
    const { unmount } = render(
      <StatSheetView path="a.json" sheet={sheet} mode="view" writable onChange={() => undefined} />,
    );
    // Dex +3, manual +1 instead of expertise.
    expect(screen.getByRole('button', { name: 'Roll Stealth: 1d20 + 4' })).toBeInTheDocument();
    unmount();
    const onChange = renderSheet('edit', sheet);
    fireEvent.click(screen.getByRole('button', { name: 'Use the automatic Stealth value' }));
    expect(onChange.mock.lastCall![0].skillOverrides).toBeUndefined();
  });

  it('uses the same proficiency markers and manual values for creatures', () => {
    const goblin: StatSheet = {
      ...aria,
      kind: 'creature',
      classes: undefined,
      challengeRating: '1/4',
      proficiencyBonus: undefined,
      savingThrowProficiencies: [],
      skills: { stealth: 2 },
      showUnsetProficiencies: undefined,
    };
    const onChange = renderSheet('edit', goblin);
    fireEvent.click(screen.getByRole('button', { name: 'Perception proficiency: not proficient' }));
    expect(onChange.mock.lastCall![0].skills).toEqual({ stealth: 2, perception: 1 });
    fireEvent.change(screen.getByLabelText('Athletics manual proficiency value'), { target: { value: '3' } });
    expect(onChange.mock.lastCall![0].skillOverrides).toEqual({ athletics: 3 });
  });
});

describe('spell slots and resources', () => {
  it('changes the level of a slot row in edit mode, offering only free levels', () => {
    const onChange = renderSheet('edit');
    const select = screen.getByRole('combobox', { name: 'Level of the level 1 slots' });
    // Aria has level 1 slots only, so every level is free.
    expect(within(select).getAllByRole('option')).toHaveLength(9);
    fireEvent.change(select, { target: { value: '4' } });
    expect(onChange.mock.lastCall![0].spellcasting.slots).toEqual([expect.objectContaining({ level: 4 })]);
  });

  it('tracks custom resources with pips in view mode', () => {
    const monk: StatSheet = { ...aria, resources: [{ name: 'Ki points', max: 3, used: 1, recharge: 'short' }] };
    const onChange = renderSheet('view', monk);
    expect(screen.getByText('Ki points')).toBeInTheDocument();
    expect(screen.getByText('· Short rest')).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Ki points: 2 of 3 left' })).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: 'Use one of Ki points' })[0]);
    expect(onChange.mock.lastCall![0].resources[0].used).toBe(2);
  });

  it('adds and edits resources in edit mode', () => {
    const onChange = renderSheet('edit');
    fireEvent.click(screen.getByRole('button', { name: 'Add resource' }));
    expect(onChange.mock.lastCall![0].resources).toEqual([{ name: '', max: 2, used: 0 }]);
  });

  it('keeps the manual value field in place: the reset button sits to its left', () => {
    renderSheet('edit', { ...aria, skillOverrides: { arcana: 1 } });
    const field = screen.getByLabelText('Arcana manual proficiency value');
    const manual = field.closest('.check__manual')!;
    expect(manual.firstElementChild).toHaveAccessibleName('Use the automatic Arcana value');
    // Skills without a manual value keep an empty placeholder in the same spot.
    const other = screen.getByLabelText('History manual proficiency value').closest('.check__manual')!;
    expect(other.firstElementChild).toHaveClass('check__reset');
  });
});

/** Renders the sheet with its changes applied, like the document panel does. */
function Stateful({ initial, mode }: { initial: StatSheet; mode: 'edit' | 'view' }) {
  const [sheet, setSheet] = useState(initial);
  return <StatSheetView path="characters/x.json" sheet={sheet} mode={mode} writable onChange={setSheet} />;
}

/** The CodeMirror view behind a one-line markdown field (names, row notes), found by its accessible name. */
const inlineEditor = (label: string, last = false) => {
  const boxes = screen.getAllByRole('textbox', { name: label, hidden: true });
  const box = last ? boxes[boxes.length - 1] : boxes[0];
  return EditorView.findFromDOM(box.closest<HTMLElement>('.cm-editor')!)!;
};

describe('adding rows, features and spells', () => {
  it('adds empty rows and focuses their name', async () => {
    render(<Stateful initial={aria} mode="edit" />);
    for (const [button, label] of [
      ['Add item', 'Item name'],
      ['Add feature', 'Feature name'],
      ['Add attack/healing', 'Attack name'],
      ['Add spell', 'Spell name'],
    ]) {
      fireEvent.click(screen.getByRole('button', { name: button }));
      await screen.findAllByRole('textbox', { name: label });
      const view = await waitFor(() => {
        const v = inlineEditor(label, true);
        expect(v.hasFocus).toBe(true);
        return v;
      });
      expect(view.state.doc.toString()).toBe('');
    }
  });

  it('starts features collapsed and expands at most one at a time', () => {
    const sheet: StatSheet = {
      ...aria,
      features: [
        { name: 'Darkvision', description: 'See in the dark.\n\nOut to 60 feet.' },
        { name: 'Fey Ancestry', description: 'Advantage against charm.\n\nMagic cannot put you to sleep.' },
      ],
    };
    render(<Stateful initial={sheet} mode="view" />);
    const details = (name: string) => screen.getByText(name).closest('details')!;
    expect(details('Darkvision')).not.toHaveAttribute('open');
    expect(details('Fey Ancestry')).not.toHaveAttribute('open');
    fireEvent.click(screen.getByText('Darkvision'));
    expect(details('Darkvision')).toHaveAttribute('open');
    fireEvent.click(screen.getByText('Fey Ancestry'));
    expect(details('Fey Ancestry')).toHaveAttribute('open');
    expect(details('Darkvision')).not.toHaveAttribute('open');
    fireEvent.click(screen.getByText('Fey Ancestry'));
    expect(details('Fey Ancestry')).not.toHaveAttribute('open');
  });

  it('shows casting details and concentrates on a spell from its Concentrate button', () => {
    const sheet: StatSheet = {
      ...aria,
      concentration: null,
      spellcasting: {
        ability: 'int',
        slots: [],
        spells: [
          { name: 'Bless', level: 1, castingTime: '1 action', duration: 'Up to 1 minute', concentration: true },
          { name: 'Hold Person', level: 2, concentration: true },
          { name: 'Shield', level: 1 },
        ],
      },
    };
    render(<Stateful initial={sheet} mode="view" />);
    expect(screen.getByText('Concentration, Up to 1 minute')).toBeInTheDocument();
    expect(screen.getByText('1 action')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Concentrate on Shield' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Concentrate on Bless' })).toHaveTextContent('Concentrate');
    fireEvent.click(screen.getByRole('button', { name: 'Concentrate on Bless' }));
    expect(screen.getByLabelText('Concentrating on')).toHaveValue('Bless');
    expect(screen.getByRole('button', { name: 'End concentration on Bless' })).toHaveTextContent('Concentrating');
    expect(screen.getByRole('button', { name: 'End concentration on Bless' })).toHaveAttribute('aria-pressed', 'true');
    // Concentrating on another spell replaces it.
    fireEvent.click(screen.getByRole('button', { name: 'Concentrate on Hold Person' }));
    expect(screen.getByRole('button', { name: 'Concentrate on Bless' })).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(screen.getByRole('button', { name: 'End concentration on Hold Person' }));
    expect(screen.getByLabelText('Concentrating on')).toHaveValue('');
  });

  it('edits casting details and the concentration flag in edit mode', () => {
    const sheet: StatSheet = {
      ...aria,
      spellcasting: { ability: 'int', slots: [], spells: [{ name: 'Bless', level: 1 }] },
    };
    const onChange = renderSheet('edit', sheet);
    // The details are folded away until the spell is expanded.
    expect(screen.queryByLabelText('Bless range')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show details of Bless' }));
    expect(screen.getByRole('button', { name: 'Hide details of Bless' })).toHaveAttribute('aria-expanded', 'true');
    fireEvent.change(screen.getByLabelText('Bless range'), { target: { value: '30 feet' } });
    expect(onChange.mock.lastCall![0].spellcasting.spells[0].range).toBe('30 feet');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Concentration' }));
    expect(onChange.mock.lastCall![0].spellcasting.spells[0].concentration).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Hide details of Bless' }));
    expect(screen.queryByLabelText('Bless description')).toBeNull();
  });

  it('sets spell slots of a level to recharge on a short rest', () => {
    const sheet: StatSheet = {
      ...aria,
      spellcasting: { ability: 'cha', slots: [{ level: 1, max: 2, used: 0 }], spells: [] },
    };
    const onChange = renderSheet('edit', sheet);
    const select = screen.getByLabelText('Level 1 slots recharge');
    expect(select).toHaveValue('long');
    fireEvent.change(select, { target: { value: 'short' } });
    expect(onChange.mock.lastCall![0].spellcasting.slots[0].recharge).toBe('short');
  });

  it('reorders features and spells in edit mode', () => {
    const sheet: StatSheet = {
      ...aria,
      features: [
        { name: 'Darkvision', description: '' },
        { name: 'Fey Ancestry', description: '' },
      ],
      spellcasting: {
        ability: 'wis',
        slots: [],
        spells: [
          { name: 'Bless', level: 1 },
          { name: 'Shield', level: 1 },
        ],
      },
    };
    const onChange = renderSheet('edit', sheet);
    fireEvent.click(screen.getByRole('button', { name: 'Darkvision actions' }));
    expect(screen.getByRole('menuitem', { name: 'Move up' })).toBeDisabled();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Move down' }));
    expect(onChange.mock.lastCall![0].features.map((f: { name: string }) => f.name)).toEqual([
      'Fey Ancestry',
      'Darkvision',
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Shield actions' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Move up' }));
    expect(onChange.mock.lastCall![0].spellcasting.spells.map((sp: { name: string }) => sp.name)).toEqual([
      'Shield',
      'Bless',
    ]);
  });

  it('reorders features and spells by dragging the menu button onto another row', () => {
    const sheet: StatSheet = {
      ...aria,
      features: [
        { name: 'Darkvision', description: '' },
        { name: 'Fey Ancestry', description: '' },
        { name: 'Trance', description: '' },
      ],
      spellcasting: {
        ability: 'wis',
        slots: [],
        spells: [
          { name: 'Bless', level: 1 },
          { name: 'Shield', level: 1 },
        ],
      },
    };
    const onChange = renderSheet('edit', sheet);
    const data = new Map<string, string>();
    const dataTransfer = {
      types: [] as string[],
      setData: (t: string, v: string) => {
        data.set(t, v);
        dataTransfer.types = [...data.keys()];
      },
      setDragImage: () => {},
      effectAllowed: '',
      dropEffect: '',
    };
    const row = (name: string) => screen.getByRole('button', { name: `${name} actions` }).closest('li')!;
    fireEvent.dragStart(screen.getByRole('button', { name: 'Darkvision actions' }), { dataTransfer });
    fireEvent.dragOver(row('Trance'), { dataTransfer });
    fireEvent.drop(row('Trance'), { dataTransfer });
    expect(onChange.mock.lastCall![0].features.map((f: { name: string }) => f.name)).toEqual([
      'Fey Ancestry',
      'Trance',
      'Darkvision',
    ]);
    data.clear();
    dataTransfer.types = [];
    fireEvent.dragStart(screen.getByRole('button', { name: 'Shield actions' }), { dataTransfer });
    fireEvent.dragOver(row('Bless'), { dataTransfer });
    fireEvent.drop(row('Bless'), { dataTransfer });
    expect(onChange.mock.lastCall![0].spellcasting.spells.map((sp: { name: string }) => sp.name)).toEqual([
      'Shield',
      'Bless',
    ]);
  });

  it('reorders spells of the same level by dragging them in view mode, but not across levels', () => {
    const sheet: StatSheet = {
      ...aria,
      spellcasting: {
        ability: 'wis',
        slots: [],
        spells: [
          { name: 'Bless', level: 1 },
          { name: 'Shield', level: 1 },
          { name: 'Fireball', level: 3 },
        ],
      },
    };
    const onChange = renderSheet('view', sheet);
    const data = new Map<string, string>();
    const dataTransfer = {
      types: [] as string[],
      setData: (t: string, v: string) => {
        data.set(t, v);
        dataTransfer.types = [...data.keys()];
      },
      setDragImage: () => {},
      effectAllowed: '',
      dropEffect: '',
    };
    const row = (name: string) => screen.getByText(name).closest('li')!;
    fireEvent.dragStart(row('Shield'), { dataTransfer });
    fireEvent.dragOver(row('Fireball'), { dataTransfer });
    fireEvent.drop(row('Fireball'), { dataTransfer });
    expect(onChange).not.toHaveBeenCalled();
    // A drop ends the drag, so the next one starts again.
    fireEvent.dragStart(row('Shield'), { dataTransfer });
    fireEvent.dragOver(row('Bless'), { dataTransfer });
    fireEvent.drop(row('Bless'), { dataTransfer });
    expect(onChange.mock.lastCall![0].spellcasting.spells.map((sp: { name: string }) => sp.name)).toEqual([
      'Shield',
      'Bless',
      'Fireball',
    ]);
  });

  it('shows the drop line on the hovered spell row in view mode, which anchors it', () => {
    const sheet: StatSheet = {
      ...aria,
      spellcasting: {
        ability: 'wis',
        slots: [],
        spells: [
          { name: 'Bless', level: 1 },
          { name: 'Shield', level: 1 },
        ],
      },
    };
    renderSheet('view', sheet);
    const data = new Map<string, string>();
    const dataTransfer = {
      types: [] as string[],
      setData: (t: string, v: string) => {
        data.set(t, v);
        dataTransfer.types = [...data.keys()];
      },
      setDragImage: () => {},
      effectAllowed: '',
      dropEffect: '',
    };
    const row = (name: string) => screen.getByText(name).closest('li')!;
    fireEvent.dragStart(row('Shield'), { dataTransfer });
    fireEvent.dragOver(row('Bless'), { dataTransfer });
    expect(row('Bless').className).toMatch(/row--drop-(before|after)/);
    expect(row('Shield').className).not.toMatch(/row--drop/);
    // The line is absolutely positioned, so every row that can show it must be its own anchor.
    const css = readFileSync('src/styles/stat-sheet.css', 'utf8');
    expect(css).toMatch(/\.feature,\s*\.item,\s*\.spell\s*\{\s*position: relative;/);
  });

  it('moves a spell up or down within its level from its right-click menu in view mode', () => {
    const sheet: StatSheet = {
      ...aria,
      spellcasting: {
        ability: 'wis',
        slots: [],
        spells: [
          { name: 'Bless', level: 1 },
          { name: 'Fireball', level: 3 },
          { name: 'Shield', level: 1 },
        ],
      },
    };
    const onChange = renderSheet('view', sheet);
    fireEvent.contextMenu(screen.getByText('Shield').closest('li')!);
    const items = useMenuStore.getState().open!.items as { label: string; disabled?: boolean; onSelect: () => void }[];
    expect(items.find((i) => i.label === 'Move down')!.disabled).toBe(true);
    act(() => items.find((i) => i.label === 'Move up')!.onSelect());
    expect(onChange.mock.lastCall![0].spellcasting.spells.map((sp: { name: string }) => sp.name)).toEqual([
      'Shield',
      'Bless',
      'Fireball',
    ]);
  });

  it('folds features in edit mode, new ones start unfolded', async () => {
    const sheet: StatSheet = { ...aria, features: [{ name: 'Darkvision', description: 'See in the dark.' }] };
    const onChange = renderSheet('edit', sheet);
    expect(screen.queryByLabelText('Darkvision description')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show details of Darkvision' }));
    expect(await screen.findByRole('textbox', { name: 'Darkvision description' })).toHaveTextContent(
      'See in the dark.',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Hide details of Darkvision' }));
    expect(screen.queryByLabelText('Darkvision description')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Add feature' }));
    expect(onChange.mock.lastCall![0].features).toHaveLength(2);
  });

  it('opens at most one spell in view mode', () => {
    const sheet: StatSheet = {
      ...aria,
      spellcasting: {
        ability: 'int',
        slots: [],
        spells: [
          { name: 'Shield', level: 1, description: 'A barrier.\n\nLasts a round.' },
          { name: 'Light', level: 0 },
          { name: 'Bless', level: 1 },
        ],
      },
    };
    renderSheet('view', sheet);
    const details = (name: string) => screen.getByText(name).closest('details')!;
    expect(details('Shield')).not.toHaveAttribute('open');
    fireEvent.click(screen.getByText('Shield'));
    expect(details('Shield')).toHaveAttribute('open');
    // Spells of other levels share the rule.
    fireEvent.click(screen.getByText('Light'));
    expect(details('Light')).toHaveAttribute('open');
    expect(details('Shield')).not.toHaveAttribute('open');
    fireEvent.click(screen.getByText('Bless'));
    expect(details('Bless')).toHaveAttribute('open');
    expect(details('Light')).not.toHaveAttribute('open');
  });
});

describe('StatSheetView item names', () => {
  const sheet = { ...aria, equipment: [{ name: '**Rope** of [Climbing](Rope.md)', quantity: 1 }] };

  it('renders markdown in item names in view mode', () => {
    renderSheet('view', sheet);
    expect(screen.getByText('Rope').tagName).toBe('STRONG');
    expect(screen.getByRole('link', { name: 'Climbing' })).toBeInTheDocument();
  });

  it('keeps the markdown text in edit mode', async () => {
    renderSheet('edit', sheet);
    await screen.findAllByRole('textbox', { name: 'Item name' });
    expect(inlineEditor('Item name').state.doc.toString()).toBe('**Rope** of [Climbing](Rope.md)');
  });

  it('renames a single item from its menu in view mode, with the raw markdown', async () => {
    const onChange = renderSheet('view', sheet);
    fireEvent.click(screen.getByRole('button', { name: /actions$/ }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Edit' }));
    await screen.findByRole('textbox', { name: 'Item name' });
    const view = inlineEditor('Item name');
    expect(view.state.doc.toString()).toBe('**Rope** of [Climbing](Rope.md)');
    await waitFor(() => expect(view.hasFocus).toBe(true));
    act(() => view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: '*Silk* rope' } }));
    fireEvent.keyDown(view.contentDOM, { key: 'Enter' });
    expect(onChange.mock.calls.at(-1)![0].equipment[0]).toEqual({ name: '*Silk* rope', quantity: 1 });
    expect(screen.queryByRole('textbox', { name: 'Item name' })).toBeNull();
  });

  it('keeps the name when the rename is cancelled or emptied', async () => {
    const onChange = renderSheet('view', sheet);
    fireEvent.click(screen.getByRole('button', { name: /actions$/ }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Edit' }));
    await screen.findByRole('textbox', { name: 'Item name' });
    const first = inlineEditor('Item name');
    act(() => first.dispatch({ changes: { from: 0, to: first.state.doc.length, insert: 'Other' } }));
    fireEvent.keyDown(first.contentDOM, { key: 'Escape' });
    expect(screen.queryByRole('textbox', { name: 'Item name' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /actions$/ }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Edit' }));
    await screen.findByRole('textbox', { name: 'Item name' });
    const second = inlineEditor('Item name');
    act(() => second.dispatch({ changes: { from: 0, to: second.state.doc.length, insert: '  ' } }));
    fireEvent.keyDown(second.contentDOM, { key: 'Enter' });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('renders markdown in attack, feature and spell names in view mode', () => {
    renderSheet('view', {
      ...aria,
      attacks: [{ name: '**Longbow**', toHit: 5, damage: '1d8' }],
      features: [{ name: '*Fey* Ancestry', description: '' }],
    });
    expect(screen.getByText('Longbow').tagName).toBe('STRONG');
    expect(screen.getByText('Fey').tagName).toBe('EM');
  });
});

describe('StatSheetView notes setting', () => {
  it.each(['view', 'edit'] as const)('hides the notes panel in %s mode when notes are switched off', (mode) => {
    useSettings.setState({ showNotes: false });
    renderSheet(mode, { ...aria, notes: 'secret' });
    expect(screen.queryByRole('button', { name: 'Enlarge notes' })).toBeNull();
    expect(screen.queryByText('secret')).toBeNull();
  });
});

describe('StatSheetView notes', () => {
  it.each(['view', 'edit'] as const)('puts the notes below the columns, not inside one, in %s mode', async (mode) => {
    renderSheet(mode, { ...aria, notes: 'x' });
    await screen.findByRole('textbox', { name: 'Notes' });
    const body = document.querySelector('.sheet__body');
    const notes = document.querySelector('.sheet__notes');
    expect(notes).not.toBeNull();
    expect(body?.contains(notes)).toBe(false);
    expect(body?.compareDocumentPosition(notes as Node)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(notes?.nextElementSibling).toBeNull();
  });

  it('keeps notes editable in view mode', async () => {
    renderSheet('view', { ...aria, notes: 'plain old note' });
    expect(await screen.findByRole('textbox', { name: 'Notes' })).toHaveTextContent('plain old note');
  });

  it('shows the notes card in view mode even when empty, and enlarges it into a popup', async () => {
    renderSheet('view', { ...aria, notes: undefined });
    fireEvent.click(screen.getByRole('button', { name: 'Enlarge notes' }));
    expect(await screen.findAllByRole('textbox', { name: 'Notes', hidden: true })).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Close Notes', hidden: true })).toBeInTheDocument();
  });

  it('shows notes rendered in a read-only campaign', () => {
    renderSheet('view', { ...aria, notes: '# Backstory' }, false);
    expect(screen.getByRole('heading', { name: 'Backstory' })).toBeInTheDocument();
  });

  it('renders markdown notes in a read-only campaign', () => {
    renderSheet('view', { ...aria, notes: '# Backstory\n\nHas a **sword**.' }, false);
    expect(screen.getByRole('heading', { name: 'Backstory' })).toBeInTheDocument();
    expect(screen.getByText('sword').tagName).toBe('STRONG');
  });

  it('edits notes in the live editor and reports them as a string', async () => {
    const onChange = renderSheet('edit', { ...aria, notes: 'plain old note' });
    const box = await screen.findByRole('textbox', { name: 'Notes' });
    expect(box).toHaveTextContent('plain old note');
    const view = EditorView.findFromDOM(box.closest<HTMLElement>('.cm-editor')!)!;
    act(() => view.dispatch({ changes: { from: 0, insert: '# ' } }));
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ notes: '# plain old note' }));
  });

  it('shows the notes and keeps them editable in view mode, and enlarges them in a popup', async () => {
    const onChange = renderSheet('view', { ...aria, notes: undefined });
    const box = await screen.findByRole('textbox', { name: 'Notes' });
    const view = EditorView.findFromDOM(box.closest<HTMLElement>('.cm-editor')!)!;
    act(() => view.dispatch({ changes: { from: 0, insert: 'hello' } }));
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ notes: 'hello' }));
    fireEvent.click(screen.getByRole('button', { name: 'Enlarge notes' }));
    expect(await screen.findByRole('button', { name: 'Close Notes', hidden: true })).toBeInTheDocument();
  });
});

describe('cards dropped onto a stat sheet', () => {
  const drop = (target: Element, type: string, payload: unknown) => {
    const data = { types: [type], getData: () => JSON.stringify(payload), dropEffect: 'copy' };
    fireEvent.dragOver(target, { dataTransfer: data });
    fireEvent.drop(target, { dataTransfer: data });
  };

  it('copies a feature card to the end of the features', () => {
    const onChange = renderSheet('view');
    drop(screen.getByRole('region', { name: 'Features & Traits' }), 'application/x-dungeon-manager-feature', {
      file: 'cards/odds.json',
      feature: { name: 'Rage', description: 'Angry.' },
    });
    const next = onChange.mock.calls.at(-1)![0] as StatSheet;
    expect(next.features.at(-1)).toMatchObject({ name: 'Rage', description: 'Angry.' });
    expect(next.features).toHaveLength(aria.features.length + 1);
  });

  it('copies an item card to the end of the equipment', () => {
    const onChange = renderSheet('view');
    drop(screen.getByRole('region', { name: 'Equipment' }), 'application/x-dungeon-manager-item', {
      file: 'cards/odds.json',
      item: { name: 'Rope', quantity: 2 },
    });
    const next = onChange.mock.calls.at(-1)![0] as StatSheet;
    expect(next.equipment?.at(-1)).toMatchObject({ name: 'Rope', quantity: 2 });
  });

  it('links an item dragged from an item card to that card, keeping the sheet quantity', () => {
    const onChange = renderSheet('view');
    drop(screen.getByRole('region', { name: 'Equipment' }), 'application/x-dungeon-manager-item', {
      file: 'cards/odds.json',
      id: 'item-1',
      item: { name: 'Rope', notes: 'Hempen' },
    });
    const next = onChange.mock.calls.at(-1)![0] as StatSheet;
    expect(next.equipment?.at(-1)).toMatchObject({
      name: 'Rope',
      quantity: 1,
      link: { file: 'cards/odds.json', item: 'item-1', sync: true },
    });
  });

  it('ignores its own features dragged onto itself', () => {
    const onChange = renderSheet('view');
    drop(screen.getByRole('region', { name: 'Features & Traits' }), 'application/x-dungeon-manager-feature', {
      file: 'characters/aria-windrunner.json',
      feature: { name: 'Rage', description: '' },
    });
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('items in edit mode', () => {
  it('are one folded row until their chevron is opened', async () => {
    renderSheet('edit', { ...aria, equipment: [{ name: 'Rope', quantity: 1, notes: 'Hemp, 50 feet' }] });
    expect(screen.queryByRole('textbox', { name: 'Rope notes' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Show details of Rope' }));
    expect(await screen.findByRole('textbox', { name: 'Rope notes' })).toBeInTheDocument();
  });
});

describe('attack rolls from items', () => {
  const smith: StatSheet = {
    ...aria,
    attacks: [],
    abilities: { ...aria.abilities, str: 16 },
    proficiencyBonus: 2,
    proficiencies: ['Martial Weapons'],
    equipment: [
      { name: 'Battleaxe', quantity: 1, damage: '1d8 slashing', tags: ['martial'] },
      { name: 'Rope', quantity: 1 },
    ],
  };

  it('adds an attack from the item menu, and only for items with damage', () => {
    const onChange = renderSheet('view', smith);
    fireEvent.click(screen.getByRole('button', { name: 'Rope actions' }));
    expect(screen.queryByRole('menuitem', { name: 'Add attack roll' })).toBeNull();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: 'Battleaxe actions' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Add attack roll' }));
    expect(onChange.mock.lastCall![0].attacks).toEqual([
      { name: 'Battleaxe', toHit: 5, damage: '1d8+3', damageType: 'slashing' },
    ]);
  });
});

describe('healing actions from spells', () => {
  it('adds a healing action from the spell menu: no to-hit, no damage type', () => {
    const caster: StatSheet = {
      ...aria,
      attacks: [],
      spellcasting: {
        ability: 'wis',
        slots: [{ level: 1, max: 3, used: 0 }],
        spells: [{ name: 'Cure Wounds', level: 1, damage: '1d8+2 radiant' }],
      },
    };
    const onChange = renderSheet('view', caster);
    fireEvent.contextMenu(screen.getByText('Cure Wounds').closest('li')!);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Player action from spell' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Healing action' }));
    expect(onChange.mock.lastCall![0].attacks).toEqual([{ name: 'Cure Wounds', damage: '1d8+2', healing: true }]);
  });
});

describe('dropping an item on the attacks', () => {
  const smith: StatSheet = {
    ...aria,
    attacks: [],
    abilities: { ...aria.abilities, str: 16 },
    proficiencyBonus: 2,
    proficiencies: ['Martial Weapons'],
  };
  const drag = (item: object) => {
    const data = { 'application/x-dungeon-manager-item': JSON.stringify({ file: '', item }) };
    return {
      types: Object.keys(data),
      getData: (t: string) => (data as Record<string, string>)[t] ?? '',
      dropEffect: '',
    };
  };

  it('makes an attack from an item with damage and ignores one without', () => {
    const onChange = renderSheet('view', smith);
    const card = screen.getByText('No attacks').closest('section')!;
    const axe = drag({ name: 'Battleaxe', damage: '1d8 slashing', tags: ['martial'] });
    fireEvent.dragOver(card, { dataTransfer: axe });
    fireEvent.drop(card, { dataTransfer: axe });
    expect(onChange.mock.lastCall![0].attacks).toEqual([
      { name: 'Battleaxe', toHit: 5, damage: '1d8+3', damageType: 'slashing' },
    ]);
    onChange.mockClear();
    fireEvent.drop(card, { dataTransfer: drag({ name: 'Rope' }) });
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('editing a linked spell of a stat sheet', () => {
  it('writes the change to the source in the library, not to the sheet', () => {
    useSpellLibrary.setState({
      campaign: [],
      global: [{ name: 'Shield', level: 1, description: 'A barrier of force.' }],
      error: null,
    });
    const sheet = {
      ...aria,
      spellcasting: {
        ability: 'int' as const,
        slots: [],
        spells: [{ name: 'Shield', level: 1, link: globalLink('Shield') }],
      },
    };
    const onChange = renderSheet('edit', sheet);
    fireEvent.click(screen.getByRole('button', { name: 'Show details of Shield' }));
    fireEvent.change(screen.getByLabelText('Shield range'), { target: { value: '60 ft' } });
    expect(useSpellLibrary.getState().global[0]).toMatchObject({ name: 'Shield', range: '60 ft' });
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('linked cards of a stat sheet', () => {
  it('shows a linked item as a link and keeps its notes folded out of the one-line row', () => {
    const sheet = {
      ...aria,
      equipment: [
        { name: 'Rope', quantity: 1, link: { global: 'Rope' }, notes: '**Strong**\n\n- 50 feet\n- hemp' },
        { name: 'Torch', quantity: 2, notes: 'Burns *1 hour*' },
        { name: 'Pebble', quantity: 1 },
      ],
    };
    renderSheet('view', sheet);
    expect(screen.getByRole('link', { name: 'Rope' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Torch' })).not.toBeInTheDocument();
    expect(screen.queryByText('Strong')).not.toBeInTheDocument();
    // An item without details has no chevron.
    expect(screen.queryByRole('button', { name: 'Show details of Pebble' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Show details of Rope' }));
    expect(screen.getByText('Strong').tagName).toBe('STRONG');
    // One row is open at a time.
    fireEvent.click(screen.getByRole('button', { name: 'Show details of Torch' }));
    expect(screen.getByText('1 hour').tagName).toBe('EM');
    expect(screen.queryByText('Strong')).not.toBeInTheDocument();
  });

  it('shows the stat fields and tags of an item in its details', () => {
    renderSheet('view', {
      ...aria,
      equipment: [{ name: 'Battleaxe', quantity: 1, damage: '1d8 slashing', tags: ['martial weapon'] }],
    });
    expect(screen.queryByText('1d8 slashing')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Show details of Battleaxe' }));
    expect(screen.getByText('1d8 slashing')).toBeInTheDocument();
    expect(screen.getByText('martial weapon')).toBeInTheDocument();
  });

  it('decouples an item whose card index no longer has the card, keeping its content', async () => {
    const { useDocuments } = await import('../documents/documentStore');
    const { serializeDataFile } = await import('../../types/dataFile');
    const { newCardIndex } = await import('../../types/cardIndex');
    useDocuments.setState({
      docs: {
        'loot.json': {
          text: serializeDataFile(newCardIndex('Loot')),
          parsed: { status: 'valid', type: 'cardIndex', data: newCardIndex('Loot') },
        },
      },
    } as never);
    const sheet = {
      ...aria,
      equipment: [{ name: 'Rope', quantity: 1, link: { file: 'loot.json', item: 'gone', sync: true } }],
    };
    const onChange = renderSheet('view', sheet);
    await waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(onChange.mock.lastCall![0].equipment[0]).toEqual({ name: 'Rope', quantity: 1 });
    useDocuments.setState({ docs: {} } as never);
  });

  it('links a feature to a library feature of the same name from its menu', () => {
    const sheet = { ...aria, features: [{ name: 'Rage', description: 'Own text' }] };
    return import('../library/featureLibrary').then(({ useFeatureLibrary }) => {
      useFeatureLibrary.setState({ global: [{ name: 'Rage', description: 'Library text' }] });
      const onChange = renderSheet('edit', sheet);
      fireEvent.click(screen.getByRole('button', { name: 'Rage actions' }));
      fireEvent.click(screen.getByRole('menuitem', { name: /Link to “Rage” in the global library/ }));
      expect(onChange.mock.lastCall![0].features[0]).toEqual({
        name: 'Rage',
        description: 'Library text',
        link: { global: 'Rage', sync: true },
      });
      useFeatureLibrary.setState({ global: [] });
    });
  });
});

describe('items of a stat sheet: order and library', () => {
  const sheet = {
    ...aria,
    equipment: [
      { name: 'Rope', quantity: 1 },
      { name: 'Torch', quantity: 2 },
    ],
  };

  it('moves an item down from its menu', () => {
    const onChange = renderSheet('view', sheet);
    fireEvent.click(screen.getByRole('button', { name: 'Rope actions' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Move down' }));
    expect(onChange.mock.lastCall![0].equipment.map((i: { name: string }) => i.name)).toEqual(['Torch', 'Rope']);
  });

  it('saves an item to the global library and links it, without its quantity', async () => {
    const { useItemLibrary } = await import('../library/itemLibrary');
    useItemLibrary.setState({ global: [] });
    const onChange = renderSheet('view', sheet);
    fireEvent.click(screen.getByRole('button', { name: 'Torch actions' }));
    // Library options sit in a submenu; with nothing to link to, *Make item file* is the one right under Edit.
    fireEvent.pointerEnter(screen.getByRole('menuitem', { name: 'Library' }));
    await act(async () => fireEvent.click(screen.getByRole('menuitem', { name: 'Save to global library' })));
    expect(useItemLibrary.getState().global).toEqual([{ name: 'Torch' }]);
    expect(onChange.mock.lastCall![0].equipment[1]).toEqual({
      name: 'Torch',
      quantity: 2,
      link: { global: 'Torch', sync: true },
    });
    useItemLibrary.setState({ global: [] });
  });
});

describe('reordering by pulling', () => {
  const dataTransfer = () => {
    const data: Record<string, string> = {};
    return {
      effectAllowed: 'uninitialized',
      dropEffect: 'none',
      setData: (type: string, value: string) => (data[type] = value),
      getData: (type: string) => data[type] ?? '',
      setDragImage: () => undefined,
      get types() {
        return Object.keys(data);
      },
    };
  };

  it('moves an item by dragging its button onto another item; the drag allows moving', () => {
    const sheet = {
      ...aria,
      equipment: [
        { name: 'Rope', quantity: 1 },
        { name: 'Torch', quantity: 1 },
      ],
    };
    const onChange = renderSheet('view', sheet);
    const dt = dataTransfer();
    fireEvent.dragStart(screen.getByRole('button', { name: 'Torch actions' }), { dataTransfer: dt });
    expect(dt.effectAllowed).toBe('copyMove');
    const target = screen.getByText('Rope').closest('li')!;
    fireEvent.dragOver(target, { dataTransfer: dt });
    fireEvent.drop(target, { dataTransfer: dt });
    expect(onChange.mock.lastCall![0].equipment.map((i: { name: string }) => i.name)).toEqual(['Torch', 'Rope']);
  });

  it('reorders attacks by dragging in view mode, and offers Move and Remove on right-click', () => {
    const sheet: StatSheet = {
      ...aria,
      attacks: [
        { name: 'Bite', toHit: 4, damage: '1d6' },
        { name: 'Claw', toHit: 4, damage: '1d4' },
      ],
    };
    const onChange = renderSheet('view', sheet);
    const dt = dataTransfer();
    fireEvent.dragStart(screen.getByText('Claw').closest('li')!, { dataTransfer: dt });
    const target = screen.getByText('Bite').closest('li')!;
    fireEvent.dragOver(target, { dataTransfer: dt });
    fireEvent.drop(target, { dataTransfer: dt });
    expect(onChange.mock.lastCall![0].attacks.map((a: { name: string }) => a.name)).toEqual(['Claw', 'Bite']);
    fireEvent.contextMenu(screen.getByText('Bite').closest('li')!);
    const items = useMenuStore.getState().open!.items as { label: string; onSelect: () => void }[];
    expect(items.map((i) => i.label)).toEqual(expect.arrayContaining(['Move up', 'Move down', 'Remove attack']));
    act(() => items.find((i) => i.label === 'Remove attack')!.onSelect());
    expect(onChange.mock.lastCall![0].attacks.map((a: { name: string }) => a.name)).toEqual(['Claw']);
  });

  it('moves a feature by dragging its row in view mode, and offers Move up / down on right-click', () => {
    const sheet: StatSheet = {
      ...aria,
      features: [
        { name: 'Darkvision', description: 'See.\n\nFar.' },
        { name: 'Lucky', description: 'Reroll.\n\nOnce.' },
      ],
    };
    const onChange = renderSheet('view', sheet);
    const dt = dataTransfer();
    fireEvent.dragStart(screen.getByText('Lucky').closest('summary')!, { dataTransfer: dt });
    const target = screen.getByText('Darkvision').closest('li')!;
    fireEvent.dragOver(target, { dataTransfer: dt });
    fireEvent.drop(target, { dataTransfer: dt });
    expect(onChange.mock.lastCall![0].features.map((f: { name: string }) => f.name)).toEqual(['Lucky', 'Darkvision']);
    fireEvent.contextMenu(screen.getByText('Darkvision').closest('li')!);
    expect(screen.getByRole('menuitem', { name: 'Move down' })).toBeInTheDocument();
  });

  describe('right-click Remove in view mode', () => {
    type Entry = { label: string; onSelect: () => void } | 'separator';
    const menu = () => useMenuStore.getState().open!.items as Entry[];
    const pick = (label: string) => {
      const entry = menu().find((i) => i !== 'separator' && i.label === label);
      if (!entry || entry === 'separator') throw new Error(`no menu entry ${label}`);
      entry.onSelect();
    };

    it('removes a feature', () => {
      const onChange = renderSheet('view', {
        ...aria,
        features: [
          { name: 'Darkvision', description: 'See.' },
          { name: 'Lucky', description: 'Reroll.' },
        ],
      });
      fireEvent.contextMenu(screen.getByText('Darkvision').closest('li')!);
      act(() => pick('Remove feature'));
      expect(onChange.mock.lastCall![0].features.map((f: { name: string }) => f.name)).toEqual(['Lucky']);
    });

    it('removes a spell', () => {
      const onChange = renderSheet('view', {
        ...aria,
        spellcasting: {
          ability: 'wis',
          slots: [],
          spells: [
            { name: 'Bless', level: 1 },
            { name: 'Shield', level: 1 },
          ],
        },
      });
      fireEvent.contextMenu(screen.getByText('Shield').closest('li')!);
      act(() => pick('Remove spell'));
      expect(onChange.mock.lastCall![0].spellcasting.spells.map((sp: { name: string }) => sp.name)).toEqual(['Bless']);
    });

    it('edits a single attack, feature and spell from the right-click menu, and Done ends it', () => {
      renderSheet('view', {
        ...aria,
        attacks: [{ name: 'Bite', toHit: 4, damage: '1d6' }],
        features: [{ name: 'Darkvision', description: 'See.' }],
        spellcasting: { ability: 'wis', slots: [], spells: [{ name: 'Bless', level: 1 }] },
      });
      expect(screen.queryByRole('textbox', { name: 'Attack name' })).not.toBeInTheDocument();
      fireEvent.contextMenu(screen.getByText('Bite').closest('li')!);
      act(() => pick('Edit attack'));
      expect(screen.getByRole('textbox', { name: 'Attack name' })).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Done editing attack' }));
      expect(screen.queryByRole('textbox', { name: 'Attack name' })).not.toBeInTheDocument();

      fireEvent.contextMenu(screen.getByText('Darkvision').closest('li')!);
      act(() => pick('Edit feature'));
      expect(screen.getByRole('textbox', { name: 'Feature name' })).toBeInTheDocument();
      fireEvent.keyDown(document, { key: 'Escape' });
      expect(screen.queryByRole('textbox', { name: 'Feature name' })).not.toBeInTheDocument();

      fireEvent.contextMenu(screen.getByText('Bless').closest('li')!);
      act(() => pick('Edit spell'));
      expect(screen.getByRole('textbox', { name: 'Spell name' })).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Done editing spell' }));
      expect(screen.queryByRole('textbox', { name: 'Spell name' })).not.toBeInTheDocument();
    });

    it('adds a new attack, feature or spell from the right-click menu', () => {
      const onChange = renderSheet('view', {
        ...aria,
        attacks: [{ name: 'Bite', toHit: 4, damage: '1d6' }],
        features: [{ name: 'Darkvision', description: 'See.' }],
        spellcasting: { ability: 'wis', slots: [], spells: [{ name: 'Bless', level: 1 }] },
      });
      fireEvent.contextMenu(screen.getByText('Bite').closest('li')!);
      act(() => pick('New player action'));
      expect(onChange.mock.lastCall![0].attacks).toHaveLength(2);
      fireEvent.contextMenu(screen.getByText('Darkvision').closest('li')!);
      act(() => pick('New feature'));
      expect(onChange.mock.lastCall![0].features).toHaveLength(2);
      fireEvent.contextMenu(screen.getByText('Bless').closest('li')!);
      act(() => pick('New spell'));
      expect(onChange.mock.lastCall![0].spellcasting.spells).toHaveLength(2);
    });

    it('offers Add on the empty space of a card', () => {
      renderSheet('view', { ...aria, attacks: [] });
      fireEvent.contextMenu(screen.getByRole('region', { name: 'Attacks' }));
      expect(menu().map((i) => (i === 'separator' ? i : i.label))).toEqual(['New player action']);
    });

    it('removes a proficiency or language', () => {
      const onChange = renderSheet('view', { ...aria, proficiencies: ['Common', 'Elvish'] });
      fireEvent.contextMenu(screen.getByText('Common').closest('li')!);
      act(() => pick('Remove Common'));
      expect(onChange.mock.lastCall![0].proficiencies).toEqual(['Elvish']);
    });

    it('shows the whole "..." menu of an inventory item, including Remove', () => {
      const onChange = renderSheet('view', { ...aria, equipment: [{ name: 'Rope', quantity: 1 }] });
      fireEvent.click(screen.getByRole('button', { name: 'Rope actions' }));
      const viaButton = menu().map((i) => (i === 'separator' ? i : i.label));
      act(() => useMenuStore.getState().open && useMenuStore.setState({ open: null }));
      fireEvent.contextMenu(screen.getByText('Rope').closest('li')!);
      expect(menu().map((i) => (i === 'separator' ? i : i.label))).toEqual(viaButton);
      act(() => pick('Remove'));
      expect(onChange.mock.lastCall![0].equipment).toEqual([]);
    });
  });

  it('adds an item file dropped on the Equipment as an item that follows the file', async () => {
    const { useDocuments } = await import('../documents/documentStore');
    const { newItemFile } = await import('../../types/item');
    const file = { ...newItemFile('Lantern'), notes: 'Burns for six hours.' };
    useDocuments.setState({
      docs: { 'items/lantern.json': { text: '', parsed: { status: 'valid', type: 'item', data: file } } },
    } as never);
    const onChange = renderSheet('view');
    const dt = { types: [DRAG_TYPE], getData: () => 'items/lantern.json', dropEffect: 'copy' };
    const equipment = screen.getByRole('region', { name: 'Equipment' });
    await act(async () => {
      fireEvent.drop(equipment, { dataTransfer: dt });
    });
    expect(onChange.mock.lastCall![0].equipment.at(-1)).toEqual({
      name: 'Lantern',
      quantity: 1,
      notes: 'Burns for six hours.',
      link: { file: 'items/lantern.json', sync: true },
    });
    useDocuments.setState({ docs: {} } as never);
  });

  describe('spending buttons', () => {
    // A feature's description is rendered (not edited) in view mode, so its codes are buttons.
    const withNotes = (description: string): StatSheet => ({
      ...aria,
      features: [{ name: 'Rage', description }],
      resources: [{ name: 'Rage', max: 3, used: 0 }],
    });

    it('spends a resource when its code is pressed in a feature', () => {
      const onChange = renderSheet('view', withNotes('Enter `resource: Rage; 2` now'));
      fireEvent.click(screen.getByText('Rage', { selector: 'summary *' }));
      fireEvent.click(screen.getByRole('button', { name: 'Rage ×2' }));
      expect(onChange.mock.lastCall![0].resources[0].used).toBe(2);
    });

    it('says why a spend failed and leaves the sheet alone', () => {
      const onChange = renderSheet('view', withNotes('`resource: Rage; 5`'));
      fireEvent.click(screen.getByText('Rage', { selector: 'summary *' }));
      onChange.mockClear();
      fireEvent.click(screen.getByRole('button', { name: 'Rage ×5' }));
      expect(onChange).not.toHaveBeenCalled();
      expect(screen.getByRole('button', { name: 'Rage ×5' })).toHaveAttribute('title', 'Not enough left (3)');
    });
  });
});
