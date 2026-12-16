import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { CombatantBar } from './CombatantBar';

const bar = (onUse?: (use: unknown) => string | undefined) =>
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
    bar(onUse);
    fireEvent.click(screen.getByRole('button', { name: 'Aria feature list' }));
    fireEvent.click(screen.getByText('Rage'));
    fireEvent.click(screen.getByRole('button', { name: 'Bonus action' }));
    expect(onUse).toHaveBeenLastCalledWith(expect.objectContaining({ kind: 'turn', turn: 'bonusAction' }));
    fireEvent.click(screen.getByRole('button', { name: 'Rage ×2' }));
    expect(onUse).toHaveBeenLastCalledWith(expect.objectContaining({ kind: 'resource', name: 'Rage', quantity: 2 }));
  });

  it('are bold text without a handler', () => {
    bar();
    fireEvent.click(screen.getByRole('button', { name: 'Aria feature list' }));
    fireEvent.click(screen.getByText('Rage'));
    expect(screen.queryByRole('button', { name: 'Bonus action' })).not.toBeInTheDocument();
    expect(screen.getByText('Bonus action').tagName).toBe('STRONG');
  });
});
