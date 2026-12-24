import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import App from '../../App';
import { useUi } from '../../app/uiStore';
import { defaultSettings, useSettings } from '../settings/settingsStore';
import { SHUFFLE_MS, useRoller } from './rollerStore';
import { dice } from './dice';

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  useSettings.setState(defaultSettings);
  useUi.setState({ sidebarOpen: true, settingsOpen: false });
  useRoller.setState({ dice: dice(1, 20), active: 0, history: [] });
});

afterEach(() => {
  act(() => useRoller.getState().close());
  vi.useRealTimers();
});

describe('dice roller popup', () => {
  it('opens from the toolbar, shuffles, then shows the total', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Roll dice' }));
    expect(useRoller.getState().open).toBe(true);
    // While shuffling, the number on screen is hidden from screen readers.
    expect(
      screen.getByRole('status', { name: 'Total', hidden: true }).querySelector('[aria-hidden="true"]'),
    ).not.toBeNull();

    act(() => vi.advanceTimersByTime(SHUFFLE_MS));
    const total = useRoller.getState().result!.total;
    expect(screen.getByRole('status', { name: 'Total', hidden: true })).toHaveTextContent(String(total));
  });

  it('shows the result at once when motion is reduced', () => {
    useSettings.setState({ motion: 'reduced' });
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Roll dice' }));
    const total = useRoller.getState().result!.total;
    expect(screen.getByRole('status', { name: 'Total', hidden: true })).toHaveTextContent(String(total));
  });

  it('switches the die type', () => {
    useSettings.setState({ diceAnimation: false });
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Roll dice' }));
    fireEvent.click(screen.getByRole('button', { name: 'Advanced', hidden: true }));
    fireEvent.click(screen.getByRole('radio', { name: 'd6', hidden: true }));
    expect(screen.getByRole('heading', { name: '1d6', hidden: true })).toBeInTheDocument();
  });

  it('keeps rolling until Stop is pressed when that setting is on', () => {
    useSettings.setState({ keepRolling: true });
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Roll dice' }));
    act(() => vi.advanceTimersByTime(SHUFFLE_MS * 10));
    expect(useRoller.getState().shuffling).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Stop', hidden: true }));
    expect(useRoller.getState().shuffling).toBe(false);
    expect(screen.getByRole('button', { name: 'Roll again', hidden: true })).toBeInTheDocument();
  });

  it('shows the text input by default and the visual controls under Advanced', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Roll dice' }));
    // The editor is a lazy chunk: wait for it (the timers are fake here).
    await act(async () => {
      await import('./DiceInput');
    });
    expect(screen.getByRole('textbox', { name: 'Roll', hidden: true })).toBeInTheDocument();
    expect(screen.getByRole('radiogroup', { name: 'Die type', hidden: true })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Modifier', hidden: true })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Advanced', hidden: true }));
    expect(screen.getByRole('group', { name: 'Modifier', hidden: true })).toBeInTheDocument();
  });

  it('adds a die group with the plus next to the text input', async () => {
    useSettings.setState({ diceAnimation: false });
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Roll dice' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add dice', hidden: true }));
    expect(useRoller.getState().dice.groups).toEqual([
      { count: 1, sides: 20 },
      { count: 1, sides: 20 },
    ]);
  });

  it('puts the die kind buttons on the last group of the roll', () => {
    useSettings.setState({ diceAnimation: false });
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Roll dice' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add dice', hidden: true }));
    fireEvent.click(screen.getByRole('radio', { name: 'd8', hidden: true }));
    expect(useRoller.getState().dice.groups.map((g) => g.sides)).toEqual([20, 8]);
  });

  it('sums only the highest dice with the advanced option', () => {
    useSettings.setState({ diceAnimation: false });
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Roll dice' }));
    fireEvent.click(screen.getByRole('button', { name: 'Advanced', hidden: true }));
    fireEvent.click(screen.getByRole('radio', { name: 'Highest', hidden: true }));
    // Without a label the roll in words is the title.
    expect(screen.getByRole('heading', { name: 'Advantage', hidden: true })).toBeInTheDocument();
    expect(document.querySelector('.dice-roller__label')).toBeNull();
    expect(screen.getAllByText(/\(dropped\)/)).toHaveLength(1);
  });
});

describe('dice roller additions', () => {
  beforeEach(() => useSettings.setState({ diceAnimation: false }));

  it('rolls advantage from the common rolls panel', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Roll dice' }));
    fireEvent.click(screen.getByRole('button', { name: /^Advantage/, hidden: true }));
    // The default Advantage keeps the name of the roll before (none here); "Advantage" shows once, not twice.
    expect(screen.getByRole('heading', { name: 'Advantage', hidden: true })).toBeInTheDocument();
    expect(document.querySelector('.dice-roller__label')).toBeNull();
  });

  it('shows what was pressed as the title, the character and the roll in words below', () => {
    render(<App />);
    act(() =>
      useRoller.getState().openRoller({ groups: [{ count: 1, sides: 20 }], modifier: 5 }, 'Aria · Dexterity check'),
    );
    expect(screen.getByRole('heading', { name: 'Dexterity check', hidden: true })).toBeInTheDocument();
    expect(document.querySelector('.dice-roller__character')).toHaveTextContent(/^Aria$/);
    expect(document.querySelector('.dice-roller__detail')).toHaveTextContent(/^1d20 \+ 5$/);
    // A kept-name common roll keeps title and character; the new roll is described in words.
    fireEvent.click(screen.getByRole('button', { name: /^Advantage/, hidden: true }));
    expect(screen.getByRole('heading', { name: 'Dexterity check', hidden: true })).toBeInTheDocument();
    expect(document.querySelector('.dice-roller__character')).toHaveTextContent(/^Aria$/);
    expect(document.querySelector('.dice-roller__detail')).toHaveTextContent(/^Advantage \+ 5$/);
  });

  it('edits the common rolls', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Roll dice' }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit common rolls', hidden: true }));
    expect(
      screen.getByRole('checkbox', { name: 'Roll 1 keeps the name of the previous roll', hidden: true }),
    ).toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: 'Add roll', hidden: true }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Name of roll 3', hidden: true }), {
      target: { value: 'Fireball' },
    });
    const notation = screen.getByRole('textbox', { name: 'Notation of roll 3', hidden: true });
    fireEvent.change(notation, { target: { value: '8x6' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save', hidden: true }));
    expect(notation).toHaveAttribute('aria-invalid', 'true');
    fireEvent.change(notation, { target: { value: '8d6' } });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Save', hidden: true })));
    fireEvent.click(screen.getByRole('button', { name: /^Fireball/, hidden: true }));
    // A common roll that doesn't keep the previous name is the title; the notation moves below it.
    expect(screen.getByRole('heading', { name: 'Fireball', hidden: true })).toBeInTheDocument();
    expect(document.querySelector('.dice-roller__label')).toHaveTextContent(/^8d6$/);
  });

  it('always opens with the common rolls editor closed', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Roll dice' }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit common rolls', hidden: true }));
    expect(screen.getByRole('button', { name: 'Save', hidden: true })).toBeInTheDocument();
    act(() => useRoller.getState().close());
    fireEvent.click(screen.getByRole('button', { name: 'Roll dice' }));
    expect(screen.queryByRole('button', { name: 'Save', hidden: true })).toBeNull();
    expect(screen.getByRole('button', { name: 'Edit common rolls', hidden: true })).toBeInTheDocument();
  });

  it('rolls a custom die size, drawn as a circle', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Roll dice' }));
    // The custom die lives in the advanced options, not next to the standard dice.
    expect(screen.queryByRole('switch', { name: /Custom die/, hidden: true })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Advanced', hidden: true }));
    fireEvent.click(screen.getByRole('switch', { name: /Custom die/, hidden: true }));
    expect(screen.getByRole('heading', { name: '1d3', hidden: true })).toBeInTheDocument();
    const sides = screen.getByRole('spinbutton', { name: 'Sides', hidden: true });
    fireEvent.change(sides, { target: { value: '7' } });
    fireEvent.submit(sides);
    expect(screen.getByRole('heading', { name: '1d7', hidden: true })).toBeInTheDocument();
  });

  it('marks a natural 1 quietly', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Roll dice' }));
    expect(screen.getByText('Natural 1')).toBeInTheDocument();
    expect(document.querySelector('.die--natural1')).not.toBeNull();
    expect(screen.queryByText('Natural 20!')).toBeNull();
    vi.restoreAllMocks();
  });

  it('celebrates a natural 20', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.999);
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Roll dice' }));
    expect(screen.getByText('Natural 20!')).toBeInTheDocument();
    expect(document.querySelector('.die--natural20')).not.toBeNull();
    expect(screen.getByRole('status', { name: 'Total', hidden: true })).toHaveTextContent('natural 20');
    vi.restoreAllMocks();
  });

  it('shows only the roll, the result and Roll again in the simple popup', () => {
    render(<App />);
    act(() => useRoller.getState().openRoller(dice(2, 6), 'Loot', undefined, { simple: true }));
    expect(screen.getByRole('button', { name: 'Roll again', hidden: true })).toBeInTheDocument();
    expect(screen.queryByRole('radiogroup', { name: 'Die type', hidden: true })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Advanced', hidden: true })).toBeNull();
    act(() => useRoller.getState().openRoller(dice(2, 6), 'Loot'));
    expect(screen.getByRole('button', { name: 'Advanced', hidden: true })).toBeInTheDocument();
    // The setting forces the full popup.
    useSettings.setState({ fullDicePopup: true });
    act(() => useRoller.getState().openRoller(dice(2, 6), 'Loot', undefined, { simple: true }));
    expect(screen.getByRole('button', { name: 'Advanced', hidden: true })).toBeInTheDocument();
  });
});
