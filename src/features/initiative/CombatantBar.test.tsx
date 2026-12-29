import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { CombatantBar, barViewMenu } from './CombatantBar';
import type { UseApi } from '../uses/useContext';

const bar = (onUse?: UseApi) =>
  render(
    <CombatantBar
      name="Aria"
      live
      statusEffects={[]}
      onStatusEffects={() => undefined}
      spells={[]}
      features={[{ name: 'Rage', description: 'Start it with `bonus action` and burn `resource: Rage; 2`.' }]}
      concentration={null}
      onConcentrate={() => undefined}
      onUse={onUse}
    />,
  );

describe('spending codes in the feature list', () => {
  it('are buttons that spend for the character', () => {
    const onUse = vi.fn(() => undefined);
    bar({ spend: onUse, spent: (use) => use.kind === 'resource' });
    fireEvent.click(screen.getByRole('button', { name: 'Aria feature list' }));
    fireEvent.click(screen.getByText('Rage'));
    fireEvent.click(screen.getByRole('button', { name: 'Bonus action' }));
    expect(onUse).toHaveBeenLastCalledWith(expect.objectContaining({ kind: 'turn', turn: 'bonusAction' }));
    fireEvent.click(screen.getByRole('button', { name: 'Rage ×2' }));
    expect(onUse).toHaveBeenLastCalledWith(expect.objectContaining({ kind: 'resource', name: 'Rage', quantity: 2 }));
    // A used up resource is drawn differently from an available action.
    expect(screen.getByRole('button', { name: 'Rage ×2' })).toHaveClass('text__use--spent');
    expect(screen.getByRole('button', { name: 'Bonus action' })).not.toHaveClass('text__use--spent');
    expect(screen.getByRole('button', { name: 'Rage ×2' })).toHaveAttribute('title', 'Rage ×2 is used up');
  });

  it('are bold text without a handler', () => {
    bar();
    fireEvent.click(screen.getByRole('button', { name: 'Aria feature list' }));
    fireEvent.click(screen.getByText('Rage'));
    expect(screen.queryByRole('button', { name: 'Bonus action' })).not.toBeInTheDocument();
    expect(screen.getByText('Bonus action').tagName).toBe('STRONG');
  });
});

describe('casting times in the spell list', () => {
  const withSpell = (castingTime: string, api?: UseApi) =>
    render(
      <CombatantBar
        name="Aria"
        live
        statusEffects={[]}
        onStatusEffects={() => undefined}
        spells={[{ name: 'Shield', level: 1, castingTime }]}
        features={[]}
        concentration={null}
        onConcentrate={() => undefined}
        onUse={api}
      />,
    );
  const open = () => {
    fireEvent.click(screen.getByRole('button', { name: 'Aria spell list' }));
    fireEvent.click(screen.getByText('Shield'));
  };

  it('is a button that spends the action it names', () => {
    const spend = vi.fn(() => undefined);
    withSpell('1 reaction, which you take when hit', { spend, spent: () => false });
    open();
    fireEvent.click(screen.getByRole('button', { name: '1 reaction, which you take when hit' }));
    expect(spend).toHaveBeenCalledWith(expect.objectContaining({ kind: 'turn', turn: 'reaction' }));
  });

  it('stays plain text for a long casting time', () => {
    withSpell('10 minutes', { spend: () => undefined, spent: () => false });
    open();
    expect(screen.queryByRole('button', { name: '10 minutes' })).not.toBeInTheDocument();
    expect(screen.getByText('10 minutes')).toBeInTheDocument();
  });
});

describe('item list', () => {
  const withItems = (api?: UseApi) =>
    render(
      <CombatantBar
        name="Aria"
        live
        statusEffects={[]}
        onStatusEffects={() => undefined}
        spells={[]}
        features={[]}
        items={[{ name: 'Potion', quantity: 2, damage: '1d4', notes: 'Drink it as a `bonus action`.' }]}
        concentration={null}
        onConcentrate={() => undefined}
        onUse={api}
      />,
    );

  it('opens the items with their stats and notes', () => {
    withItems();
    fireEvent.click(screen.getByRole('button', { name: 'Aria item list' }));
    expect(screen.getByRole('region', { name: 'Aria item list' })).toBeInTheDocument();
    fireEvent.click(screen.getByText('Potion'));
    expect(screen.getByText('1d4')).toBeInTheDocument();
  });

  it('spends the keywords of an item note like in the other lists', () => {
    const spend = vi.fn(() => undefined);
    withItems({ spend, spent: () => false });
    fireEvent.click(screen.getByRole('button', { name: 'Aria item list' }));
    fireEvent.click(screen.getByText('Potion'));
    fireEvent.click(screen.getByRole('button', { name: 'Bonus action' }));
    expect(spend).toHaveBeenCalledWith(expect.objectContaining({ kind: 'turn', turn: 'bonusAction' }));
  });
});

describe('spell slot buttons', () => {
  const withSlots = (api?: UseApi) =>
    render(
      <CombatantBar
        name="Aria"
        live
        statusEffects={[]}
        onStatusEffects={() => undefined}
        spells={[
          { name: 'Fire Bolt', level: 0 },
          { name: 'Shield', level: 1 },
        ]}
        features={[]}
        concentration={null}
        onConcentrate={() => undefined}
        onUse={api}
      />,
    );

  it('puts a spend button next to the level title, for levels from 1st on', () => {
    const spend = vi.fn(() => undefined);
    withSlots({ spend, spent: () => false });
    fireEvent.click(screen.getByRole('button', { name: 'Aria spell list' }));
    expect(screen.getAllByRole('button', { name: 'Use slot' })).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Use slot' }));
    expect(spend).toHaveBeenCalledWith(expect.objectContaining({ kind: 'slot', level: 1, quantity: 1 }));
  });

  it('shows how many slots are left next to the button', () => {
    withSlots({ spend: () => undefined, spent: () => false, remaining: () => ({ left: 2, max: 4 }) });
    fireEvent.click(screen.getByRole('button', { name: 'Aria spell list' }));
    expect(screen.getByText('2/4 left')).toBeInTheDocument();
  });

  it('shows plain titles when nothing can be spent', () => {
    withSlots();
    fireEvent.click(screen.getByRole('button', { name: 'Aria spell list' }));
    expect(screen.queryByRole('button', { name: 'Use slot' })).toBeNull();
  });
});

describe('item quantities', () => {
  const render2 = (onItemQuantity?: (i: number, q: number) => void, live = true) =>
    render(
      <CombatantBar
        name="Aria"
        live={live}
        statusEffects={[]}
        onStatusEffects={() => undefined}
        spells={[]}
        features={[]}
        items={[{ name: 'Arrows', quantity: 20 }, { name: 'Rope' }]}
        onItemQuantity={onItemQuantity}
        concentration={null}
        onConcentrate={() => undefined}
      />,
    );

  it('consumes items with a small field without opening the row', () => {
    const change = vi.fn();
    render2(change);
    fireEvent.click(screen.getByRole('button', { name: 'Aria item list' }));
    const field = screen.getByRole('textbox', { name: 'Arrows quantity' });
    fireEvent.click(field);
    expect(field.closest('details')).not.toHaveAttribute('open');
    fireEvent.change(field, { target: { value: '19' } });
    expect(change).toHaveBeenCalledWith(0, 19);
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Rope quantity' }), { key: 'ArrowDown' });
    expect(change).toHaveBeenCalledWith(1, 0);
  });

  it('shows plain text without a way to change it', () => {
    render2(undefined);
    fireEvent.click(screen.getByRole('button', { name: 'Aria item list' }));
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.getByText('× 20')).toBeInTheDocument();
  });
});

describe('attack list', () => {
  it('opens from the axe button and lists the attacks with their dice', () => {
    render(
      <CombatantBar
        name="Aria"
        live
        statusEffects={[]}
        onStatusEffects={() => undefined}
        spells={[]}
        features={[]}
        attacks={[{ name: 'Fire Bolt', toHit: 5, damage: '2d10', damageType: 'fire' }]}
        concentration={null}
        onConcentrate={() => undefined}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Aria attack list' }));
    expect(screen.getByRole('region', { name: 'Aria attack list' })).toHaveTextContent('Fire Bolt');
    expect(screen.getByRole('button', { name: 'Roll Fire Bolt damage: 2d10' })).toBeInTheDocument();
  });
});

describe('barViewMenu', () => {
  it('lists the available lists and toggles the open one', () => {
    const set = vi.fn();
    const [view] = barViewMenu({ spells: true, attacks: true, items: false }, 'attacks', set);
    if (view === 'separator' || !('submenu' in view)) throw new Error('expected a submenu');
    const labels = view.submenu.map((e) => e !== 'separator' && e.label);
    expect(labels).toEqual(['Spell list', 'Attack list']);
    const [spells, attacks] = view.submenu;
    if (spells === 'separator' || attacks === 'separator' || !('onSelect' in spells) || !('onSelect' in attacks))
      throw new Error('expected items');
    spells.onSelect();
    expect(set).toHaveBeenLastCalledWith('spells');
    attacks.onSelect();
    expect(set).toHaveBeenLastCalledWith(null);
    expect(barViewMenu({}, null, set)).toEqual([]);
  });
});

describe('the open list and the other buttons', () => {
  it('closes when the status effect button is pressed, and the list buttons switch or close it', () => {
    bar();
    const list = screen.getByRole('button', { name: 'Aria feature list' });
    fireEvent.click(list);
    expect(list).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Add a status effect to Aria' }));
    expect(list).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(list);
    fireEvent.click(list);
    expect(list).toHaveAttribute('aria-expanded', 'false');
  });
});
