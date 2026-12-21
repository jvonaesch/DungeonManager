import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { AutocompleteInput } from './AutocompleteInput';
import { matchOptions } from './autocompleteMatch';

const options = [
  { value: 'characters/aria.json', label: 'Aria Windrunner' },
  { value: 'characters/mira.json', label: 'Mira' },
  { value: 'monsters/goblin.json', label: 'Goblin' },
];

describe('matchOptions', () => {
  it('finds the text in values and labels, those starting with it first', () => {
    expect(matchOptions(options, 'gob').map((o) => o.value)).toEqual(['monsters/goblin.json']);
    expect(matchOptions(options, 'wind').map((o) => o.value)).toEqual(['characters/aria.json']);
    expect(matchOptions(options, 'mi').map((o) => o.value)).toEqual(['characters/mira.json']);
    expect(matchOptions(options, 'char')).toHaveLength(2);
  });

  it('leaves out an option that is typed exactly', () => {
    expect(matchOptions(options, 'characters/mira.json')).toEqual([]);
  });
});

function Field({ onEnter = () => {} }: { onEnter?: () => void }) {
  const [value, setValue] = useState('');
  return <AutocompleteInput label="File path" value={value} onChange={setValue} options={options} onEnter={onEnter} />;
}

describe('AutocompleteInput', () => {
  it('cycles the suggestions with the arrow keys and takes one with Tab', () => {
    render(<Field />);
    const input = screen.getByRole('combobox', { name: 'File path' });
    fireEvent.change(input, { target: { value: 'char' } });
    expect(screen.getAllByRole('option')).toHaveLength(2);
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(screen.getByRole('option', { selected: true })).toHaveTextContent('characters/mira.json');
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(screen.getByRole('option', { selected: true })).toHaveTextContent('characters/aria.json');
    fireEvent.keyDown(input, { key: 'ArrowUp' });
    fireEvent.keyDown(input, { key: 'Tab' });
    expect(input).toHaveValue('characters/mira.json');
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('takes the first suggestion with Tab when none is highlighted', () => {
    render(<Field />);
    const input = screen.getByRole('combobox', { name: 'File path' });
    fireEvent.change(input, { target: { value: 'gob' } });
    fireEvent.keyDown(input, { key: 'Tab' });
    expect(input).toHaveValue('monsters/goblin.json');
  });

  it('takes the highlighted suggestion with Enter, and submits with Enter otherwise', () => {
    const onEnter = vi.fn();
    render(<Field onEnter={onEnter} />);
    const input = screen.getByRole('combobox', { name: 'File path' });
    fireEvent.change(input, { target: { value: 'gob' } });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(input).toHaveValue('monsters/goblin.json');
    expect(onEnter).not.toHaveBeenCalled();
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onEnter).toHaveBeenCalledTimes(1);
  });

  it('takes a clicked suggestion and closes with Escape', () => {
    render(<Field />);
    const input = screen.getByRole('combobox', { name: 'File path' });
    fireEvent.change(input, { target: { value: 'a' } });
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(screen.queryByRole('listbox')).toBeNull();
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.mouseDown(screen.getByRole('option', { name: /mira/ }));
    expect(input).toHaveValue('characters/mira.json');
  });
});
