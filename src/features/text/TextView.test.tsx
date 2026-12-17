import { setFocus } from './tableField';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { EditorView } from '@codemirror/view';
import { useState } from 'react';
import { TextView } from './TextView';
import { useLibraryCard } from '../library/libraryCardStore';
import { useSpellLibrary } from '../library/spellLibrary';
import { useCampaign } from '../campaign/campaignStore';
import { MemoryFs } from '../campaign/fs/memoryFs';
import { useWorkspace } from '../workspace/workspaceStore';
import { useDocuments } from '../documents/documentStore';
import { resetNaming } from '../documents/namedFiles';
import { useSettings } from '../settings/settingsStore';
import { useMenuStore } from '../../app/menu/menuStore';
import { useTextUi } from './textUi';
import { useRoller } from '../dice/rollerStore';
import '../documents/references';

let fs: MemoryFs;
const openFile = vi.fn();

beforeEach(async () => {
  resetNaming();
  openFile.mockClear();
  useWorkspace.setState({ openFile } as never);
  useDocuments.setState({ docs: {} });
  useTextUi.getState().clear();
  fs = new MemoryFs('Test', {
    'Index.md': '',
    'notes/Goblin.md': '# Goblin\n\n## Tactics\n\nHides.',
    'creatures/Wolf.json': '{}',
    'maps/town.png': 'png',
  });
  await useCampaign.getState().openFs(fs, 'folder');
});

/** Opens the editor of a writable text and returns its CodeMirror view. */
async function editor(container: HTMLElement): Promise<EditorView> {
  await screen.findByRole('textbox', { name: 'Text of Index.md' });
  return EditorView.findFromDOM(container.querySelector<HTMLElement>('.cm-editor')!)!;
}

function Harness({
  text,
  path = 'Index.md',
  writable = true,
  mode,
}: {
  text: string;
  path?: string;
  writable?: boolean;
  mode?: 'edit' | 'view';
}) {
  const [value, setValue] = useState(text);
  return <TextView path={path} text={value} writable={writable} mode={mode} onChange={setValue} />;
}

describe('TextView (editing)', () => {
  it('shows no placeholder when empty and focuses the editor with a click beside the text', async () => {
    const { container } = render(<Harness text="" />);
    const view = await editor(container);
    expect(container.querySelector('.cm-placeholder')).toBeNull();
    fireEvent.mouseDown(container.querySelector('.text__editor')!);
    expect(view.hasFocus).toBe(true);
  });

  it('opens the text menu with a right-click on the empty area of the editor', async () => {
    const { container } = render(<Harness text="" />);
    await editor(container);
    fireEvent.contextMenu(container.querySelector('.text__editor')!);
    expect(useMenuStore.getState().open?.label).toBe('Text actions');
  });
});

describe('TextView (picture and tags in the front matter)', () => {
  const text = '---\ntags: [monster, cave]\nimage: maps/town.png\nrank: 3\n---\n# Hello';

  it('shows the tags and the picture of a note, and the front matter table only when asked', () => {
    useSettings.setState({ showFrontMatter: false });
    const { unmount } = render(<Harness mode="view" text={text} />);
    expect(screen.getByText('monster')).toBeInTheDocument();
    expect(screen.getByText('cave')).toBeInTheDocument();
    expect(screen.queryByRole('table', { name: 'Front matter' })).toBeNull();
    unmount();
    useSettings.setState({ showFrontMatter: true });
    render(<Harness mode="view" text={text} />);
    const table = screen.getByRole('table', { name: 'Front matter' });
    expect(table).toHaveTextContent('rank');
    expect(table).toHaveTextContent('3');
    useSettings.setState({ showFrontMatter: false });
  });

  it('hides the tags with their button in edit mode without removing them from the file', async () => {
    const { container } = render(<Harness text={text} />);
    const view = await editor(container);
    fireEvent.click(screen.getByTitle('Hide tags'));
    expect(screen.queryByText('monster')).toBeNull();
    expect(view.state.doc.toString()).toBe(text);
    fireEvent.click(screen.getByTitle('Show tags'));
    expect(screen.getByText('monster')).toBeInTheDocument();
  });
});

describe('TextView (tasks in the rendered text)', () => {
  it('toggles a task checkbox of the view mode, but not in a read-only campaign', () => {
    const { unmount } = render(<Harness mode="view" text={'- [ ] one\n- [x] two'} />);
    const boxes = screen.getAllByRole('checkbox', { name: 'Task' });
    expect(boxes[0]).not.toBeChecked();
    fireEvent.click(boxes[0]);
    expect(screen.getAllByRole('checkbox', { name: 'Task' })[0]).toBeChecked();
    unmount();
    render(<Harness writable={false} text={'- [ ] one'} />);
    expect(screen.getByRole('checkbox', { name: 'Task' })).toBeDisabled();
  });
});

describe('TextView (cursor on click)', () => {
  it('puts the cursor at the nearest position when the padding is clicked', async () => {
    const { container } = render(<Harness text={'first\nsecond'} />);
    const view = await editor(container);
    // jsdom has no layout: report the first line for the padding click.
    view.posAtCoords = () => 2;
    fireEvent.mouseDown(container.querySelector('.text__editor')!);
    expect(view.state.selection.main.head).toBe(2);
  });
});

describe('library links in the live editor', () => {
  it('knows entries without a kind and links with spaces in the address', async () => {
    useSpellLibrary.setState({ global: [{ name: 'Goblin Gamble', level: 1 }], campaign: [] });
    const text =
      '[[library:Goblin Gamble]] [a](library:Goblin%20Gamble) [c](library:Goblin Gamble) [d](library:Nope Nope)';
    const { container } = render(<Harness text={text} />);
    await editor(container);
    const links = Array.from(container.querySelectorAll('.cm-md-link')).map((l) => [
      l.textContent,
      l.classList.contains('cm-md-link--missing'),
    ]);
    expect(links).toEqual([
      ['Goblin Gamble', false],
      ['a', false],
      ['c', false],
      ['d', true],
    ]);
  });
});

describe('TextView (read-only)', () => {
  it('shows the file name as title and renders markdown', () => {
    render(<Harness writable={false} text={'# Heading\n\nSome **bold** and *italic* text\n\n- one\n- two'} />);
    expect(screen.getByRole('heading', { name: 'Index' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Heading' })).toBeInTheDocument();
    expect(screen.getByText('bold').tagName).toBe('STRONG');
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });

  it('opens a [[library:Name]] link as a library card instead of a file', () => {
    useSpellLibrary.setState({ global: [{ name: 'Goblin Gamble', level: 1 }], campaign: [] });
    useLibraryCard.setState({ target: null });
    render(<Harness writable={false} text={'Cast [[library:spell/Goblin Gamble|the gamble]] and [[library:Nope]].'} />);
    fireEvent.click(screen.getByRole('link', { name: 'the gamble' }));
    expect(useLibraryCard.getState().target).toEqual({ kind: 'spells', scope: 'global', name: 'Goblin Gamble' });
    expect(openFile).not.toHaveBeenCalled();
    // An entry that does not exist is marked, not linked.
    expect(screen.queryByRole('link', { name: 'library:Nope' })).toBeNull();
    expect(screen.getByText('Nope', { exact: false })).toHaveClass('text__link--missing');
  });

  it('shows a library link without alias as the entry name only', () => {
    useSpellLibrary.setState({ global: [{ name: 'Water Walk', level: 3 }], campaign: [] });
    render(
      <Harness writable={false} text={'Cross with [[library:spell/Water Walk]] or [](<library:spell/Water Walk>).'} />,
    );
    expect(screen.getAllByRole('link', { name: 'Water Walk' })).toHaveLength(2);
    expect(screen.queryByText('library:spell/Water Walk', { exact: false })).toBeNull();
  });

  it('opens a [text](library:Name) link as a library card', () => {
    useSpellLibrary.setState({ global: [{ name: 'Goblin Gamble', level: 1 }], campaign: [] });
    useLibraryCard.setState({ target: null });
    render(
      <Harness
        writable={false}
        text={'Cast [the gamble](<library:spell/Goblin Gamble>) or [nothing](library:Nope).'}
      />,
    );
    fireEvent.click(screen.getByRole('link', { name: 'the gamble' }));
    expect(useLibraryCard.getState().target).toEqual({ kind: 'spells', scope: 'global', name: 'Goblin Gamble' });
    expect(screen.getByText('nothing')).toHaveClass('text__link--missing');
  });

  it('reads [text](library:Name with spaces) without brackets or encoding', () => {
    useSpellLibrary.setState({ global: [{ name: 'Goblin Gamble', level: 1 }], campaign: [] });
    render(<Harness writable={false} text={'Cast [the gamble](library:Goblin Gamble) now.'} />);
    expect(screen.getByRole('link', { name: 'the gamble' })).toBeInTheDocument();
  });

  it('opens [[Name]] links by file name, from any folder', () => {
    render(<Harness writable={false} text="See [[goblin]] and [[Wolf|the wolf]] and [text](creatures/Wolf.json)." />);
    fireEvent.click(screen.getByRole('link', { name: 'goblin' }));
    expect(openFile).toHaveBeenCalledWith('notes/Goblin.md', { newTab: false });
    fireEvent.click(screen.getByRole('link', { name: 'the wolf' }));
    expect(openFile).toHaveBeenCalledWith('creatures/Wolf.json', { newTab: false });
    fireEvent.click(screen.getByRole('link', { name: 'text' }));
    expect(openFile).toHaveBeenLastCalledWith('creatures/Wolf.json', { newTab: false });
    fireEvent.click(screen.getByRole('link', { name: 'goblin' }), { ctrlKey: true, shiftKey: true });
    expect(openFile).toHaveBeenLastCalledWith('notes/Goblin.md', { newTab: true });
    useSettings.setState({ alwaysNewTab: true });
    fireEvent.click(screen.getByRole('link', { name: 'goblin' }));
    expect(openFile).toHaveBeenLastCalledWith('notes/Goblin.md', { newTab: true });
    useSettings.setState({ alwaysNewTab: false });
  });

  it('turns `dice: …` code into a button that opens the dice roller', () => {
    render(<Harness writable={false} text="Shoot `dice: 1d20+5 | Longbow` now." />);
    fireEvent.click(screen.getByRole('button', { name: /Longbow/ }));
    expect(useRoller.getState().open).toBe(true);
    expect(useRoller.getState().label).toBe('Longbow');
  });

  it('asks the opened note to scroll to a [[Note#Heading]]', () => {
    render(<Harness writable={false} text="[[Goblin#Tactics]]" />);
    fireEvent.click(screen.getByRole('link', { name: 'Goblin > Tactics' }));
    expect(useTextUi.getState().anchor).toEqual({ path: 'notes/Goblin.md', heading: 'Tactics' });
  });

  it('never runs file content: HTML is text, unsafe links are not links, web links open safely', () => {
    const { container } = render(
      <Harness
        writable={false}
        text={
          '<script>alert(1)</script>\n\n[bad](javascript:alert(1)) [web](https://example.com)\n\n![x](https://tracker.example/p.png)'
        }
      />,
    );
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText('<script>alert(1)</script>')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'bad' })).toBeNull();
    const web = screen.getByRole('link', { name: 'web' });
    expect(web).toHaveAttribute('target', '_blank');
    expect(web).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('draws a callout as a box with its title', () => {
    const { container } = render(<Harness writable={false} text={'> [!warning] Careful\n> The **floor** is lava'} />);
    const box = container.querySelector('.text__callout--warning');
    expect(box).toHaveTextContent('Careful');
    expect(box).toHaveTextContent('The floor is lava');
    expect(box).not.toHaveTextContent('[!warning]');
  });

  it('folds callouts marked - or + in the rendered text', () => {
    const { container } = render(
      <Harness writable={false} text={'> [!faq]- Closed\n> secret\n\n> [!note]+ Open\n> shown'} />,
    );
    const [closed, open] = [...container.querySelectorAll('details')];
    expect(closed).not.toHaveAttribute('open');
    expect(open).toHaveAttribute('open');
    expect(closed.querySelector('summary')).toHaveTextContent('Closed');
  });

  it('is read-only in read-only campaigns', () => {
    render(<Harness text="plain" writable={false} />);
    fireEvent.click(screen.getByText('plain'));
    expect(screen.queryByRole('textbox', { name: /Text of/ })).toBeNull();
  });
});

describe('TextView (editor)', () => {
  it('has the file name as title and no experimental badge', async () => {
    const { container } = render(<Harness text="" />);
    await editor(container);
    expect(screen.queryByText('Experimental')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Index' })).toBeInTheDocument();
  });

  it('is always editable and keeps the file as plain markdown', async () => {
    const text = '---\ntags: [npc]\n---\n# Title\n\n==highlight== and [[Goblin|the goblin]] and **bold**';
    const { container } = render(<Harness text={text} />);
    const view = await editor(container);
    expect(view.state.doc.toString()).toBe(text);
    view.dispatch({ changes: { from: view.state.doc.length, insert: ' more' } });
    expect(view.state.doc.toString()).toBe(text + ' more');
  });

  it('reports every edit and follows changes of the text from outside (undo)', async () => {
    const onChange = vi.fn();
    const { container, rerender } = render(<TextView path="Index.md" text="one" writable onChange={onChange} />);
    const view = await editor(container);
    view.dispatch({ changes: { from: 3, insert: ' two' } });
    expect(onChange).toHaveBeenLastCalledWith('one two');
    rerender(<TextView path="Index.md" text="one two" writable onChange={onChange} />);
    onChange.mockClear();
    rerender(<TextView path="Index.md" text="one" writable onChange={onChange} />);
    expect(view.state.doc.toString()).toBe('one');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('autosaves when the editor loses focus', async () => {
    const onBlur = vi.fn();
    const { container } = render(<TextView path="Index.md" text="x" writable onChange={() => {}} onBlur={onBlur} />);
    await editor(container);
    fireEvent.blur(container.querySelector('.cm-content')!);
    expect(onBlur).toHaveBeenCalled();
  });

  it('draws a dice roll as a button away from the cursor and keeps the code while the cursor is in it', async () => {
    const { container } = render(<Harness text={'# Big\n\nShoot `dice: d20+5 | Longbow` now'} />);
    const view = await editor(container);
    view.dispatch({ selection: { anchor: 0 } });
    await waitFor(() => expect(container.querySelector('.cm-md-roll-widget .text__roll')).not.toBeNull());
    expect(container.querySelector('.cm-content')!.textContent).not.toContain('dice:');
    view.focus();
    view.dispatch({ selection: { anchor: view.state.doc.toString().indexOf('d20') } });
    await waitFor(() => expect(container.querySelector('.cm-md-roll-widget')).toBeNull());
    expect(container.querySelector('.cm-content')!.textContent).toContain('dice: d20+5');
  });

  it('styles markdown while editing: headings, bold and links; symbols are hidden away from the cursor', async () => {
    const { container } = render(<Harness text={'# Big\n\nsome **bold** and [[Goblin]] and [[Dragon]]'} />);
    await editor(container);
    expect(container.querySelector('.cm-md-h1')).not.toBeNull();
    expect(container.querySelector('.cm-md-strong')?.textContent).toContain('bold');
    const links = [...container.querySelectorAll('.cm-md-wikilink')];
    expect(links.map((l) => l.textContent)).toEqual(['Goblin', 'Dragon']);
    expect(links[0]).not.toHaveClass('cm-md-link--missing');
    expect(links[1]).toHaveClass('cm-md-link--missing');
    // Unfocused: the symbols are not in the DOM at all.
    expect(container.querySelector('.cm-content')!.textContent).not.toContain('**');
    expect(container.querySelector('.cm-content')!.textContent).not.toContain('[[');
  });

  it('shows the symbols of the element the cursor touches only, not of the whole line', async () => {
    const { container } = render(<Harness text={'a **bold** and *it* and [[Goblin]] and `x`'} />);
    const view = await editor(container);
    const content = () => container.querySelector('.cm-content')!.textContent ?? '';
    view.focus();
    view.dispatch({ selection: { anchor: 5 } });
    await waitFor(() => expect(content()).toContain('**bold**'));
    expect(content()).not.toContain('*it*');
    expect(content()).not.toContain('[[');
    expect(content()).not.toContain('`');
    view.dispatch({ selection: { anchor: view.state.doc.toString().indexOf('Goblin') + 2 } });
    await waitFor(() => expect(content()).toContain('[[Goblin]]'));
    expect(content()).not.toContain('**');
  });

  it('does not treat link text or inline symbols as atomic, so arrow keys step one letter at a time', async () => {
    const { container } = render(<Harness text={'xx [[Goblin Tongue]] and **b** yy'} />);
    const view = await editor(container);
    view.focus();
    view.dispatch({ selection: { anchor: 0 } });
    const doc = view.state.doc.toString();
    const atomic = view.state.facet(EditorView.atomicRanges).map((f) => f(view));
    const covers = (pos: number) =>
      atomic.some((set) => {
        let hit = false;
        set.between(pos, pos, (from, to) => {
          if (from < pos && pos < to) hit = true;
        });
        return hit;
      });
    for (let pos = doc.indexOf('[[') + 1; pos < doc.indexOf(']]') + 2; pos++) expect(covers(pos)).toBe(false);
    for (let pos = doc.indexOf('**') + 1; pos < doc.lastIndexOf('**') + 2; pos++) expect(covers(pos)).toBe(false);
  });

  it('survives typing an empty [[]] link', async () => {
    const { container } = render(<Harness text="a" />);
    const view = await editor(container);
    view.dispatch({ changes: { from: 1, insert: ' [[]]' } });
    view.dispatch({ changes: { from: 4, insert: 'Gob' } });
    expect(container.querySelector('.cm-md-wikilink')?.textContent).toBe('Gob');
  });

  it('draws callouts as boxes', async () => {
    const { container } = render(<Harness text={'> [!tip] Nice\n> body\n\n> [!note]\n> more'} />);
    await editor(container);
    expect(container.querySelectorAll('.cm-md-callout--tip')).toHaveLength(2);
    expect(container.querySelectorAll('.cm-md-callout--note')).toHaveLength(2);
    expect(container.querySelector('.cm-md-callout-label')?.textContent).toBe('Note');
  });

  it('opens a link of a line away from the cursor with a click and creates missing notes', async () => {
    const { container } = render(<Harness text={'[[Goblin]]\n\n[[Dragon]]\n\nend'} path="notes/Goblin.md" />);
    await screen.findByRole('textbox', { name: 'Text of notes/Goblin.md' });
    fireEvent.mouseDown(container.querySelectorAll('.cm-md-wikilink')[0]);
    expect(openFile).toHaveBeenCalledWith('notes/Goblin.md', { newTab: false });
    fireEvent.mouseDown(container.querySelectorAll('.cm-md-wikilink')[1]);
    await waitFor(async () => expect(await fs.exists('notes/Dragon.md')).toBe(true));
  });

  it('folds callouts in the editor: [!x]- starts folded and the chevron toggles, the text is untouched', async () => {
    const text = '> [!note]- Hidden\n> secret body\n\nafter';
    const { container } = render(<Harness text={text} />);
    const view = await editor(container);
    expect(container.querySelector('.cm-content')!.textContent).not.toContain('secret body');
    expect(container.querySelectorAll('.cm-md-fold-toggle')).toHaveLength(1);
    const toggle = container.querySelector('.cm-md-fold-toggle')!;
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.mouseDown(toggle);
    expect(container.querySelector('.cm-content')!.textContent).toContain('secret body');
    expect(container.querySelector('.cm-md-fold-toggle')).toHaveAttribute('aria-expanded', 'true');
    expect(view.state.doc.toString()).toBe(text);
  });

  it('always draws a table as a table and keeps the cursor out of it', async () => {
    const text = '| Name | HP |\n| --- | ---: |\n| Goblin | 7 |\n| [[Goblin]] | **9** |\n\nend';
    const { container } = render(<Harness text={text} />);
    const view = await editor(container);
    view.dispatch({ selection: { anchor: view.state.doc.length } });
    const table = container.querySelector('.cm-md-table-widget table')!;
    expect(table.querySelectorAll('th')).toHaveLength(2);
    expect(table.querySelectorAll('tbody tr')).toHaveLength(2);
    expect(table.querySelector('strong')).toHaveTextContent('9');
    expect(table.querySelector('[data-link-kind="wiki"]')).toHaveTextContent('Goblin');
    // A cursor that would land in the table is moved past it: to its end from above, to its start from below.
    view.dispatch({ selection: { anchor: 0 } });
    view.dispatch({ effects: setFocus.of(true) });
    view.dispatch({ selection: { anchor: 5 } });
    const tableEnd = text.indexOf('\n\nend');
    // ... onto the empty line below the table.
    expect(view.state.selection.main.head).toBe(tableEnd + 1);
    view.dispatch({ selection: { anchor: tableEnd + 3 } });
    view.dispatch({ selection: { anchor: 7 } });
    expect(view.state.selection.main.head).toBe(0);
    expect(container.querySelector('.cm-md-table-widget')).not.toBeNull();
    expect(view.state.doc.toString()).toBe(text);
  });

  it('never rests the cursor on a table, and keeps typing, pasting and deleting out of it', async () => {
    const table = '| a | b |\n| --- | --- |\n| 1 | 2 |';
    const text = `# T\n\n${table}\n\nnext line here`;
    const { container } = render(<Harness text={text} />);
    const view = await editor(container);
    view.dispatch({ effects: setFocus.of(true) });
    const from = text.indexOf('| a');
    const to = from + table.length;
    const key = (anchor: number) => view.dispatch({ selection: { anchor }, userEvent: 'select' });
    const head = () => view.state.selection.main.head;
    // Click after the table; Left steps over the table to the line above; Right steps back below it.
    view.dispatch({ selection: { anchor: to + 1 }, userEvent: 'select.pointer' });
    expect(head()).toBe(to + 1);
    key(to);
    expect(head()).toBe(from - 1);
    key(from);
    expect(head()).toBe(to + 1);
    // Typing or pasting there keeps an empty line between the table and the text.
    view.dispatch({ changes: { from: head(), insert: 'PASTED' }, userEvent: 'input.paste' });
    expect(view.state.doc.toString()).toBe(`# T\n\n${table}\n\nPASTED\nnext line here`);
    // Backspace on the empty line and at the edges never deletes the table or pulls the text up to it.
    const { deleteCharBackward, deleteCharForward } = await import('@codemirror/commands');
    view.dispatch({ selection: { anchor: to + 1 } });
    deleteCharBackward(view);
    expect(view.state.doc.toString()).toBe(`# T\n\n${table}\n\nPASTED\nnext line here`);
    expect(head()).toBe(from - 1);
    deleteCharForward(view);
    expect(view.state.doc.toString()).toContain(table);
  });

  it('draws pictures of the campaign and not pictures from the web', async () => {
    const text = '![town](maps/town.png)\n\n![[town.png]]\n\n![web](https://tracker.example/p.png)\n\nend';
    const { container } = render(<Harness text={text} />);
    const view = await editor(container);
    view.dispatch({ selection: { anchor: view.state.doc.length } });
    expect(container.querySelectorAll('img.cm-md-picture')).toHaveLength(2);
    expect(container.querySelector('img[src^="https"]')).toBeNull();
    expect(view.state.doc.toString()).toBe(text);
  });

  it('renames the file when its title is changed', async () => {
    render(<Harness text="" />);
    fireEvent.click(screen.getByRole('heading', { name: 'Index' }));
    const input = screen.getByRole('textbox', { name: 'Document name' });
    fireEvent.blur(input, { target: { value: 'Start here' } });
    await waitFor(async () => expect(await fs.exists('Start here.md')).toBe(true));
    expect(await fs.exists('Index.md')).toBe(false);
  });
});
