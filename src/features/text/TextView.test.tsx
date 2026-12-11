import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { TextView } from './TextView';
import { useCampaign } from '../campaign/campaignStore';
import { MemoryFs } from '../campaign/fs/memoryFs';
import { useWorkspace } from '../workspace/workspaceStore';
import { useDocuments } from '../documents/documentStore';
import { resetNaming } from '../documents/namedFiles';
import { useTextUi } from './textUi';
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
  });
  await useCampaign.getState().openFs(fs, 'folder');
});

function Harness({ text, mode = 'view', path = 'Index.md' }: { text: string; mode?: 'view' | 'edit'; path?: string }) {
  const [value, setValue] = useState(text);
  return <TextView path={path} text={value} mode={mode} writable onChange={setValue} />;
}

describe('TextView', () => {
  it('shows the file name as title and renders markdown', () => {
    render(<Harness text={'# Heading\n\nSome **bold** and *italic* text\n\n- one\n- two'} />);
    expect(screen.getByRole('heading', { name: 'Index' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Heading' })).toBeInTheDocument();
    expect(screen.getByText('bold').tagName).toBe('STRONG');
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });

  it('opens [[Name]] links by file name, from any folder', () => {
    render(<Harness text="See [[goblin]] and [[Wolf|the wolf]] and [text](creatures/Wolf.json)." />);
    fireEvent.click(screen.getByRole('link', { name: 'goblin' }));
    expect(openFile).toHaveBeenCalledWith('notes/Goblin.md');
    fireEvent.click(screen.getByRole('link', { name: 'the wolf' }));
    expect(openFile).toHaveBeenCalledWith('creatures/Wolf.json');
    fireEvent.click(screen.getByRole('link', { name: 'text' }));
    expect(openFile).toHaveBeenLastCalledWith('creatures/Wolf.json');
  });

  it('asks the opened note to scroll to a [[Note#Heading]]', () => {
    render(<Harness text="[[Goblin#Tactics]]" />);
    fireEvent.click(screen.getByRole('link', { name: 'Goblin > Tactics' }));
    expect(useTextUi.getState().anchor).toEqual({ path: 'notes/Goblin.md', heading: 'Tactics' });
  });

  it('creates a note for a link to a name that does not exist yet', async () => {
    render(<Harness text="[[Dragon]]" path="notes/Goblin.md" />);
    const link = screen.getByRole('link', { name: 'Dragon' });
    expect(link).toHaveClass('text__link--missing');
    fireEvent.click(link);
    await waitFor(async () => expect(await fs.exists('notes/Dragon.md')).toBe(true));
    await waitFor(() => expect(openFile).toHaveBeenCalledWith('notes/Dragon.md', { mode: 'edit' }));
  });

  it('never runs file content: HTML is text, unsafe links are not links, web links open safely', () => {
    const { container } = render(
      <Harness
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

  it('edits the markdown in edit mode', () => {
    render(<Harness text="old" mode="edit" />);
    const editor = screen.getByRole('textbox', { name: 'Text of Index.md' });
    fireEvent.change(editor, { target: { value: 'new' } });
    expect(editor).toHaveValue('new');
  });

  it('renames the file when its title is changed', async () => {
    render(<Harness text="" />);
    fireEvent.click(screen.getByRole('heading', { name: 'Index' }));
    const input = screen.getByRole('textbox', { name: 'Name' });
    fireEvent.blur(input, { target: { value: 'Start here' } });
    await waitFor(async () => expect(await fs.exists('Start here.md')).toBe(true));
    expect(await fs.exists('Index.md')).toBe(false);
  });
});
