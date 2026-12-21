import type { IDockviewHeaderActionsProps } from 'dockview-react';
import { Icon } from '../../icons/Icon';
import { openMenu } from '../../app/menu/menuStore';
import { useWorkspace, type DocumentParams } from './workspaceStore';
import { useDocuments } from '../documents/documentStore';
import { useCampaign } from '../campaign/campaignStore';
import { canUndo, undoInPanel } from '../documents/undo';
import { useSheetMode, useSheetUi, useShowSource } from '../stat-sheet/sheetUi';
import { useUi } from '../../app/uiStore';
import { useSettings } from '../settings/settingsStore';
import { isMarkdownPath } from '../campaign/fs/paths';
import { useIsTopRightTile } from '../backlinks/topRightTile';

/**
 * Tile controls in the top-right corner of every tile: the Edit/View toggle for stat sheets and the tile menu.
 * See docs/ui/Canvas and Tiles.md#Tile menu
 */
export function TileMenu({ group, activePanel, panels, containerApi }: IDockviewHeaderActionsProps) {
  const path = (activePanel?.params as Partial<DocumentParams> | undefined)?.path;
  const panelId = activePanel?.id;
  /** Data files with their own view (stat sheets, initiative) get the Edit/View toggle and a source switch. */
  const viewType = useDocuments((s) => {
    const parsed = path ? s.docs[path]?.parsed : undefined;
    return parsed?.status === 'valid' ? parsed.type : null;
  });
  /** Texts have the Edit/View toggle too (they open in edit mode), but no JSON source. */
  const isText = !!path && isMarkdownPath(path);
  const isSheet = viewType !== null;
  const writable = useCampaign((s) => !!s.fs?.writable);
  /** The phone layout shows one tab only, so there is nothing to split or close besides the tab itself. */
  const phone = useUi((s) => s.phone);
  // Texts and item files open in edit mode.
  const mode = useSheetMode(panelId, isText || viewType === 'item');
  const showSource = useShowSource(panelId);
  /** JSON data actions are hidden unless Settings → *Show JSON data options* is on. */
  const jsonOptions = useSettings((s) => s.showJsonOptions);
  /** The top right tile holds the button that shows the right sidebar while it is hidden (docs/ui/Backlinks.md). */
  const topRight = useIsTopRightTile(containerApi, group.id);
  const rightbarOpen = useUi((s) => s.rightbarOpen);
  const split = (direction: 'right' | 'below') =>
    path && useWorkspace.getState().openFile(path, { direction, referenceGroup: group.id });

  // On the phone a text is always edited, so only sheets get the Done tick.
  const toggles = (isSheet || (isText && !phone)) && !showSource && writable && !!panelId;

  // Phone, edit mode: a tick that switches back to view mode replaces the ⋯ menu (Phone Layout.md#One tab).
  if (phone && toggles && mode === 'edit')
    return (
      <div className="tile-actions">
        <button
          type="button"
          className="icon-button icon-button--small tile-actions__done"
          title="Done: back to view mode"
          onClick={() => useSheetUi.getState().setMode(panelId, 'view')}
        >
          <Icon name="check" label="Done editing" />
        </button>
      </div>
    );

  return (
    <div className="tile-actions">
      {(isSheet || isText) && !showSource && writable && panelId && !phone && (
        <div
          className="mode-toggle"
          role="radiogroup"
          aria-label={
            isText
              ? 'Text mode'
              : viewType === 'initiative'
                ? 'Initiative mode'
                : viewType === 'party'
                  ? 'Party mode'
                  : viewType === 'tables'
                    ? 'Tables mode'
                    : viewType === 'spellList'
                      ? 'Spell list mode'
                      : viewType === 'cardIndex'
                        ? 'Card index mode'
                        : viewType === 'item'
                          ? 'Item mode'
                          : 'Sheet mode'
          }
        >
          {(['view', 'edit'] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={mode === m}
              className="mode-toggle__option"
              title={
                isText
                  ? m === 'edit'
                    ? 'Edit mode: write the text'
                    : 'View mode: the rendered text, not editable'
                  : m === 'edit'
                    ? viewType === 'initiative'
                      ? 'Edit mode: add, remove and change participants'
                      : viewType === 'party'
                        ? 'Edit mode: add, remove and reorder members'
                        : viewType === 'tables'
                          ? 'Edit mode: every table at once (each table also has its own pencil)'
                          : viewType === 'spellList'
                            ? 'Edit mode: every list at once (each list also has its own pencil)'
                            : viewType === 'cardIndex'
                              ? 'Edit mode: every card at once (each card also has its own pencil)'
                              : viewType === 'item'
                                ? 'Edit mode: change the item'
                                : 'Edit mode: change everything'
                    : viewType === 'initiative'
                      ? 'View mode: only live values (turns, initiative, HP, conditions)'
                      : viewType === 'party'
                        ? 'View mode: resources and rests'
                        : viewType === 'tables'
                          ? 'View mode: roll on the tables'
                          : viewType === 'spellList'
                            ? 'View mode: read the spells'
                            : viewType === 'cardIndex'
                              ? 'View mode: read and roll the cards'
                              : viewType === 'item'
                                ? 'View mode: read the item'
                                : 'View mode: only live values (HP, XP, conditions)'
              }
              onClick={() => useSheetUi.getState().setMode(panelId, m)}
            >
              <Icon name={m === 'edit' ? 'pencil' : 'eye'} size={14} />
              {m === 'edit' ? 'Edit' : 'View'}
            </button>
          ))}
        </div>
      )}
      {topRight && !rightbarOpen && !phone && (
        <button
          type="button"
          className="icon-button icon-button--small"
          title="Show the right sidebar (backlinks)"
          aria-expanded={false}
          aria-controls="rightbar"
          onClick={() => useUi.getState().setRightbarOpen(true)}
        >
          <Icon name="rightbar-expand" label="Show the right sidebar" />
        </button>
      )}
      <button
        type="button"
        className="icon-button icon-button--small"
        title="Tile options"
        onClick={(e) =>
          openMenu(
            e.currentTarget,
            [
              // On the phone *Edit* lives here instead of the Edit/View toggle; in edit mode a tick replaces this menu.
              ...(phone && toggles
                ? [
                    {
                      label: 'Edit',
                      icon: 'pencil' as const,
                      onSelect: () => useSheetUi.getState().setMode(panelId, 'edit'),
                    },
                    'separator' as const,
                  ]
                : []),
              {
                label: 'Undo (Ctrl+Z)',
                icon: 'undo',
                disabled: !canUndo(activePanel, 'undo'),
                onSelect: () => undoInPanel(activePanel, 'undo'),
              },
              {
                label: 'Redo (Ctrl+Y)',
                icon: 'redo',
                disabled: !canUndo(activePanel, 'redo'),
                onSelect: () => undoInPanel(activePanel, 'redo'),
              },
              ...(phone
                ? []
                : [
                    'separator' as const,
                    {
                      label: 'Split right',
                      icon: 'split-right' as const,
                      disabled: !path,
                      onSelect: () => split('right'),
                    },
                    {
                      label: 'Split down',
                      icon: 'split-down' as const,
                      disabled: !path,
                      onSelect: () => split('below'),
                    },
                  ]),
              ...(isSheet && panelId && jsonOptions
                ? [
                    'separator' as const,
                    {
                      label: showSource
                        ? viewType === 'initiative'
                          ? 'Show initiative'
                          : viewType === 'party'
                            ? 'Show party'
                            : viewType === 'tables'
                              ? 'Show tables'
                              : viewType === 'spellList'
                                ? 'Show spell list'
                                : viewType === 'cardIndex'
                                  ? 'Show card index'
                                  : viewType === 'item'
                                    ? 'Show item'
                                    : 'Show sheet'
                        : 'Show JSON source',
                      icon: showSource
                        ? viewType === 'initiative'
                          ? ('sword' as const)
                          : viewType === 'party'
                            ? ('users' as const)
                            : viewType === 'tables'
                              ? ('table' as const)
                              : viewType === 'spellList'
                                ? ('scroll' as const)
                                : viewType === 'cardIndex'
                                  ? ('cards' as const)
                                  : viewType === 'item'
                                    ? ('chest' as const)
                                    : ('user' as const)
                        : ('braces' as const),
                      onSelect: () => useSheetUi.getState().toggleSource(panelId),
                    },
                  ]
                : []),
              'separator',
              ...(phone
                ? [{ label: 'Close', icon: 'close' as const, onSelect: () => activePanel?.api.close() }]
                : [
                    {
                      label: 'Close other tabs',
                      icon: 'close-others' as const,
                      disabled: panels.length < 2,
                      onSelect: () => panels.filter((p) => p !== activePanel).forEach((p) => p.api.close()),
                    },
                    {
                      label: 'Close tile',
                      icon: 'close' as const,
                      onSelect: () => containerApi.removeGroup(group),
                    },
                  ]),
            ],
            'Tile options',
          )
        }
      >
        <Icon name="more" size={16} label="Tile options" />
      </button>
    </div>
  );
}
