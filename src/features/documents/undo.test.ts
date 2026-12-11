import { beforeEach, describe, expect, it } from 'vitest';
import type { IDockviewPanel } from 'dockview-react';
import { useDocuments } from './documentStore';
import { canUndo, inSidebar, isTextEntry, undoInPanel, undoShortcut } from './undo';
import { useCampaign } from '../campaign/campaignStore';
import { MemoryFs } from '../campaign/fs/memoryFs';
import { useSheetUi } from '../stat-sheet/sheetUi';
import { newDataFile, serializeDataFile } from '../../types/dataFile';
import type { StatSheet } from '../../types/statSheet';

const sheet = newDataFile('statSheet', 'Aria') as StatSheet;
const panel = { id: 'tab-1', params: { path: 'aria.json' } } as unknown as IDockviewPanel;
const tick = () => new Promise<void>((r) => setTimeout(r, 0));

const current = () => JSON.parse(useDocuments.getState().docs['aria.json'].text) as StatSheet;
const edit = async (next: Partial<StatSheet>) => {
  useDocuments.getState().setText('aria.json', serializeDataFile({ ...current(), ...next }));
  await tick();
};

beforeEach(async () => {
  await useCampaign.getState().openFs(new MemoryFs('Test', { 'aria.json': serializeDataFile(sheet) }), 'folder');
  useDocuments.setState({ docs: {} });
  useSheetUi.setState({ modes: { 'tab-1': 'view' }, source: {} });
  await useDocuments.getState().load('aria.json');
});

describe('undo shortcuts', () => {
  it('matches Ctrl+Z, Ctrl+Y and Ctrl+Shift+Z', () => {
    const key = (k: Partial<KeyboardEvent>) =>
      undoShortcut({ key: 'z', ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...k });
    expect(key({ ctrlKey: true })).toBe('undo');
    expect(key({ metaKey: true, key: 'Z', shiftKey: true })).toBe('redo');
    expect(key({ ctrlKey: true, key: 'y' })).toBe('redo');
    expect(key({ key: 'z' })).toBeNull();
    expect(key({ ctrlKey: true, altKey: true })).toBeNull();
  });

  it('leaves text fields their own undo', () => {
    const input = document.createElement('input');
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    expect(isTextEntry(input)).toBe(true);
    expect(isTextEntry(document.createElement('textarea'))).toBe(true);
    expect(isTextEntry(checkbox)).toBe(false);
    expect(isTextEntry(document.createElement('button'))).toBe(false);
    const numberField = document.createElement('input');
    numberField.setAttribute('data-app-undo', '');
    expect(isTextEntry(numberField)).toBe(false);
  });
});

describe('undo in a tab', () => {
  it('undoes and redoes through the normal save path', async () => {
    await edit({ hitPoints: { ...sheet.hitPoints, current: 3 } });
    expect(canUndo(panel, 'undo')).toBe(true);
    undoInPanel(panel, 'undo');
    expect(current().hitPoints.current).toBe(sheet.hitPoints.current);
    expect(useDocuments.getState().docs['aria.json'].dirty).toBe(true);
    undoInPanel(panel, 'redo');
    expect(current().hitPoints.current).toBe(3);
    expect(canUndo(panel, 'redo')).toBe(false);
  });

  it('switches to edit mode only for changes that need it', async () => {
    await edit({ hitPoints: { ...sheet.hitPoints, current: 3 } });
    undoInPanel(panel, 'undo');
    expect(useSheetUi.getState().modes['tab-1']).toBe('view');

    await edit({ hitPoints: { ...sheet.hitPoints, max: 30 } });
    undoInPanel(panel, 'undo');
    expect(current().hitPoints.max).toBe(sheet.hitPoints.max);
    expect(useSheetUi.getState().modes['tab-1']).toBe('edit');
  });
});

describe('inSidebar', () => {
  it('is true for elements inside the sidebar only', () => {
    document.body.innerHTML = '<aside id="sidebar"><button>row</button></aside><main><button>tab</button></main>';
    const [row, tab] = document.querySelectorAll('button');
    expect(inSidebar(row)).toBe(true);
    expect(inSidebar(tab)).toBe(false);
    expect(inSidebar(null)).toBe(false);
  });
});
