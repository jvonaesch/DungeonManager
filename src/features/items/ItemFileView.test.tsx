import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ItemFileView } from './ItemFileView';
import { newItemFile } from '../../types/item';
import { MenuHost } from '../../app/menu/MenuHost';
import { useConfirmStore } from '../../app/dialogs/confirmStore';
import { useItemLibrary } from '../library/itemLibrary';

describe('ItemFileView', () => {
  it('hides a field with its button without removing the value', () => {
    const onChange = vi.fn();
    render(
      <ItemFileView
        path="items/axe.json"
        item={{ ...newItemFile('Axe'), damage: '1d8 slashing' }}
        mode="edit"
        writable
        onChange={onChange}
      />,
    );
    expect(screen.getByRole('textbox', { name: 'Damage' })).toHaveValue('1d8 slashing');
    fireEvent.click(screen.getByTitle('Hide damage'));
    expect(screen.queryByRole('textbox', { name: 'Damage' })).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTitle('Show damage'));
    expect(screen.getByRole('textbox', { name: 'Damage' })).toHaveValue('1d8 slashing');
  });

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
    expect(screen.getByText('Rope')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Add item/ })).toBeNull();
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

  it('shows the link options at the top', () => {
    render(
      <ItemFileView
        path="items/lamp.json"
        item={newItemFile('Lamp')}
        mode="view"
        writable
        onChange={() => undefined}
      />,
    );
    const links = screen.getByRole('group', { name: 'Item links' });
    expect(links.textContent).toContain('Link to library item');
    expect(links.querySelector('button')?.hasAttribute('disabled')).toBe(true);
    expect(links.compareDocumentPosition(screen.getByText('Lamp')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('packs items into the item in edit mode', () => {
    const onChange = vi.fn();
    render(
      <ItemFileView
        path="items/kit.json"
        item={{ ...newItemFile('Kit'), contents: [{ name: 'Rope', quantity: 1 }] }}
        mode="edit"
        writable
        onChange={onChange}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Add item/ }));
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({
        contents: [
          { name: 'Rope', quantity: 1 },
          { name: '', quantity: 1 },
        ],
      }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Remove Rope from the pack' }));
    expect(onChange).toHaveBeenLastCalledWith(expect.not.objectContaining({ contents: expect.anything() }));
  });

  it('hides the pack contents until the pack button is on, and confirms before removing contents', async () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <ItemFileView path="items/a.json" item={newItemFile('A')} mode="edit" writable onChange={onChange} />,
    );
    expect(screen.queryByRole('region', { name: 'Pack contents' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Pack' }));
    expect(screen.getByRole('region', { name: 'Pack contents' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Pack' }));
    expect(screen.queryByRole('region', { name: 'Pack contents' })).toBeNull();
    rerender(
      <ItemFileView
        path="items/a.json"
        item={{ ...newItemFile('A'), contents: [{ name: 'Rope', quantity: 1 }] }}
        mode="edit"
        writable
        onChange={onChange}
      />,
    );
    expect(screen.getByRole('region', { name: 'Pack contents' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Pack' }));
    expect(onChange).not.toHaveBeenCalled();
    useConfirmStore.getState().request?.resolve(true);
    await waitFor(() =>
      expect(onChange).toHaveBeenCalledWith(expect.not.objectContaining({ contents: expect.anything() })),
    );
  });

  it('offers a picture to choose only in edit mode', () => {
    const { unmount } = render(
      <ItemFileView path="items/a.json" item={newItemFile('A')} mode="view" writable onChange={() => undefined} />,
    );
    expect(screen.queryByRole('button', { name: 'Choose picture' })).toBeNull();
    unmount();
    render(
      <ItemFileView path="items/a.json" item={newItemFile('A')} mode="edit" writable onChange={() => undefined} />,
    );
    expect(screen.getByRole('button', { name: 'Choose picture' })).toBeTruthy();
  });

  it('saves the item to the global library from the bookmark and links the file to it', async () => {
    useItemLibrary.setState({ global: [], campaign: [] });
    const save = vi.fn(async () => true);
    useItemLibrary.setState({ save } as never);
    const onChange = vi.fn();
    render(
      <>
        <ItemFileView
          path="items/lamp.json"
          item={{ ...newItemFile('Lamp'), notes: 'Bright.' }}
          mode="view"
          writable
          onChange={onChange}
        />
        <MenuHost />
      </>,
    );
    fireEvent.click(screen.getByRole('button', { name: /Save Lamp to the library/ }));
    fireEvent.click(await screen.findByRole('menuitem', { name: /Save to global library/ }));
    await vi.waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(save).toHaveBeenCalledWith('global', { name: 'Lamp', notes: 'Bright.' });
    expect(onChange.mock.calls[0][0].link).toEqual({ global: 'Lamp', sync: true });
  });
  it('shows the stat fields and the rarity on the page, and turns fields on in edit mode', () => {
    const onChange = vi.fn();
    const { container, rerender } = render(
      <ItemFileView
        path="items/sword.json"
        item={{ ...newItemFile('Sword'), damage: '1d8 slashing', rarity: 'rare', tags: ['martial weapon'] }}
        mode="view"
        writable
        onChange={onChange}
      />,
    );
    expect(screen.getByText('1d8 slashing')).toBeTruthy();
    expect(screen.getByText('martial weapon')).toBeTruthy();
    expect(container.querySelector('.item-file')?.getAttribute('data-rarity')).toBe('rare');
    expect(screen.queryByRole('button', { name: 'Armor class' })).toBeNull();
    rerender(
      <ItemFileView
        path="items/sword.json"
        item={{ ...newItemFile('Sword'), damage: '1d8 slashing' }}
        mode="edit"
        writable
        onChange={onChange}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Armor class' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Armor class' }), { target: { value: '+2' } });
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ damage: '1d8 slashing', armorClass: '+2' }));
  });
});
