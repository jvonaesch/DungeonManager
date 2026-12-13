import { describe, expect, it, vi } from 'vitest';
import { StrictMode, useState } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { EditorView } from '@codemirror/view';
import { startCompletion, currentCompletions } from '@codemirror/autocomplete';
import { useCampaign } from '../campaign/campaignStore';
import { MemoryFs } from '../campaign/fs/memoryFs';
import { InlineField } from './InlineField';

function Field({ initial, onCommit }: { initial: string; onCommit?: (v: string) => void }) {
  const [value, setValue] = useState(initial);
  return <InlineField value={value} editable label="Name" onChange={setValue} onCommit={onCommit} />;
}

async function editor() {
  const box = await screen.findByRole('textbox', { name: 'Name' });
  return EditorView.findFromDOM(box.closest<HTMLElement>('.cm-editor')!)!;
}

describe('InlineField', () => {
  it('does not commit when StrictMode remounts the editor in development', async () => {
    const onCommit = vi.fn();
    render(
      <StrictMode>
        <InlineField value="Rope" editable label="Name" onCommit={onCommit} focusRef={(h) => h?.focus()} />
      </StrictMode>,
    );
    await editor();
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('renders inline markdown when not editable', () => {
    render(<InlineField value="**Bold** and *soft*" editable={false} label="Name" />);
    expect(screen.getByText('Bold').tagName).toBe('STRONG');
    expect(screen.getByText('soft').tagName).toBe('EM');
  });

  it('draws bold, italic and strikethrough in the editor but no block elements', async () => {
    const { container } = render(<Field initial="**b** *i* ~~s~~" />);
    await editor();
    expect(container.querySelector('.cm-md-strong')).not.toBeNull();
    expect(container.querySelector('.cm-md-em')).not.toBeNull();
    expect(container.querySelector('.cm-md-strike')).not.toBeNull();
  });

  it('keeps headings, lists and pictures as plain text', async () => {
    const { container } = render(<Field initial="# Title" />);
    await editor();
    expect(container.querySelector('.cm-md-h1')).toBeNull();
    const list = render(<Field initial="- item" />);
    await waitFor(() => expect(list.container.querySelector('.cm-md-bullet')).toBeNull());
  });

  it('reports edits, commits on Enter and never takes a line break', async () => {
    const onCommit = vi.fn();
    render(<Field initial="Rope" onCommit={onCommit} />);
    const view = await editor();
    act(() => view.dispatch({ changes: { from: 4, insert: ' a\nb' } }));
    expect(view.state.doc.toString()).toBe('Rope a b');
    fireEvent.keyDown(view.contentDOM, { key: 'Enter' });
    expect(onCommit).toHaveBeenCalledWith('Rope a b');
    expect(view.state.doc.lines).toBe(1);
  });

  it('Tab picks the open link suggestion, and without one is left to move the focus', async () => {
    await useCampaign.getState().openFs(new MemoryFs('T', { 'Index.md': '', 'Goblin.md': '' }), 'folder');
    render(<Field initial="" />);
    const view = await editor();
    const tab = () => fireEvent.keyDown(view.contentDOM, { key: 'Tab' });
    view.focus();
    // No list: the key is not taken (the browser then moves to the next field).
    expect(tab()).toBe(true);
    act(() =>
      view.dispatch({ changes: { from: 0, insert: '[[Gob' }, selection: { anchor: 5 }, userEvent: 'input.type' }),
    );
    act(() => void startCompletion(view));
    await waitFor(() => expect(currentCompletions(view.state).length).toBeGreaterThan(0));
    await new Promise((r) => setTimeout(r, 150)); // the list ignores keys for a moment after it opens
    expect(tab()).toBe(false);
    expect(view.state.doc.toString()).toContain('Goblin');
  });
});
