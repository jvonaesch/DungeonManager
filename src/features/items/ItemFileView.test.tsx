import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ItemFileView } from './ItemFileView';
import { newItemFile } from '../../types/item';
import { useItemLibrary } from '../library/itemLibrary';

describe('ItemFileView', () => {
  it('shows the name, notes and pack contents', () => {
    render(
      <ItemFileView
        path="items/pack.json"
        item={{
          ...newItemFile('Explorer pack'),
          notes: 'Everything for the road.',
          contents: [{ name: 'Rope', quantity: 1 }],
        }}
        mode="view"
        writable
        onChange={() => undefined}
      />,
    );
    expect(screen.getByText('Explorer pack')).toBeTruthy();
    expect(screen.getByText('Everything for the road.')).toBeTruthy();
    expect(screen.getByText(/1 × Rope/)).toBeTruthy();
  });

  it('shows the description of the item it follows', () => {
    useItemLibrary.setState({ global: [{ name: 'Lantern', notes: 'Burns for six hours.' }] });
    render(
      <ItemFileView
        path="items/lamp.json"
        item={{ ...newItemFile('Lamp'), link: { global: 'Lantern', sync: true } }}
        mode="view"
        writable
        onChange={() => undefined}
      />,
    );
    expect(screen.getByText('Lantern')).toBeTruthy();
    expect(screen.getByText('Burns for six hours.')).toBeTruthy();
  });
});
