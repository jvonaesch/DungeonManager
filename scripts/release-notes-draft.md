# Revised release notes

Ready-to-paste drafts for the 21 published prereleases. These summaries group related changes and leave out implementation details and intermediate fixes.

## v0.4.6-beta

## Highlights
- Library tables now open in a popup sized to the table, and linked card titles use the same styling as other cards.
- Card and stat-sheet titles and icons have a consistent style. Proficiency and language chips can be reordered or copied by dragging.
- Renaming a library entry updates links to it, and table entries can link to other table cards in the same index.
- The example campaign has been rewritten for new game masters. Random Tables and Spell List documents are deprecated; the example now uses a card index instead.
- Attack menus support dragging to reorder attacks. Library edits return to the entry view when saved.

**Full Changelog**: https://github.com/jvonaesch/DungeonManager/compare/v0.4.5-beta...v0.4.6-beta

## v0.4.5-beta

## Highlights
- Browse and edit library entries in a tab or popup. Library entries can be embedded in one another, dragged into the file tree or onto files, and linked when added to a card index.
- Card indexes accept dropped files and SRD entries, including as previews; item descriptions can scroll, and linked card titles open in the library.
- Import items and stat sheets directly from SRD search results, and edit library tables using the table-card editor.
- The example campaign includes more content and can be reset with its library restored.
- Proficiencies and languages are easier to add and manage. Card and popup titles now show icons and use clearer sizing.

**Full Changelog**: https://github.com/jvonaesch/DungeonManager/compare/v0.4.4-beta...v0.4.5-beta

## v0.4.4-beta

## Highlights
- Link features and items to library entries, and follow those links from card indexes. Item notes support Markdown and can be expanded or folded.
- Reorder items on a stat sheet by dragging, save them to a library, and add library items from the new-file menu.
- Item files now have their own view and edit modes, descriptions, pictures, and pack controls. They can also be saved to the library.
- Spell drops in stat-sheet view mode and item reordering have been improved. Short item notes appear inline; longer notes remain available in the expanded view.

**Full Changelog**: https://github.com/jvonaesch/DungeonManager/compare/v0.4.3-beta...v0.4.4-beta

## v0.4.3-beta

## Highlights
- Try the experimental card index for tables, spells, features, items, and stat sheets. Cards support links, drag-and-drop, and context menus.
- Spell lists are available as an experimental document type, with linked spells and a column layout.
- Markdown previews and links work in item names and other short fields. Renamed files update links in those fields.
- Random-table entries support Markdown and links to other cards; clicking a linked entry can locate its card.
- Added icons to menus and a setting to disable experimental features.

**Full Changelog**: https://github.com/jvonaesch/DungeonManager/compare/v0.4.2-beta...v0.4.3-beta

## v0.4.2-beta

## Highlights
- Add a notes panel to encounter and party files, controlled by one show-or-hide setting.
- Ctrl/Cmd-click a link in the editor to open it in a background tab.

**Full Changelog**: https://github.com/jvonaesch/DungeonManager/compare/v0.4.1-beta...v0.4.2-beta

## v0.4.1-beta

## Highlights
- Edit Markdown tables directly in the editor, including cell formatting and row or column controls. Lists and embedded previews have improved spacing.
- Open links in a background tab with Ctrl/Cmd-click. New tabs open beside the active tab, and back/forward navigation restores the selected tab.
- Copy, cut, and paste files and folders from the sidebar.
- Sheet notes can be placed at the bottom of a stat sheet or shown full-width. Editor cursor movement and inline Markdown navigation are more precise.

**Full Changelog**: https://github.com/jvonaesch/DungeonManager/compare/v0.4.0-beta...v0.4.1-beta

## v0.4.0-beta

The first planned feature set is complete for table-ready use.

## Highlights
- Dice rolls in text are easier to read, and initiative stat sheets can open in an existing tile.
- Single-table embeds no longer show an enlarge button.

**Full Changelog**: https://github.com/jvonaesch/DungeonManager/compare/v0.3.9-alpha...v0.4.0-beta

## v0.3.9-alpha

## Highlights
- Try the experimental live Markdown editor, with table and picture editing, callout folding, and heading completion. Sheet notes can use the same editor.
- Text can link to and embed documents and tables; embeds have consistent spacing and a dedicated table-card presentation.
- Markdown can include dice-roll buttons, which also work in the live editor.
- The example campaign is now a goblin dungeon crawl. Initiative cards and stat-sheet editing have several layout improvements.

**Full Changelog**: https://github.com/jvonaesch/DungeonManager/compare/v0.3.8-alpha...v0.3.9-alpha

## v0.3.8-alpha

## Highlights
- Add Markdown text files with Obsidian-style links, document embeds, table links, and cross-file table references.
- Linked table entries can be opened or rolled from their table icon; clicking a link shows where the linked table is.
- Choose how files open in tabs, and use the new-tab button to open a separate tab. Initiative columns can be configured.
- Initiative concentration controls and dropdowns are easier to use. The GitHub Pages preview now tracks the latest build.

**Full Changelog**: https://github.com/jvonaesch/DungeonManager/compare/v0.3.7-alpha...v0.3.8-alpha

## v0.3.7-alpha

## Highlights
- Random tables are ready to use: edit names and rows in place, reorder rows, choose a die, and create or link files from entries.
- Find random tables in campaign and global libraries. Linked entries show their file type and can be opened or moved.
- Rename documents from their titles and keep links in sync; deleting files can be undone.
- Settings and new-file menus are grouped for easier navigation.

**Full Changelog**: https://github.com/jvonaesch/DungeonManager/compare/v0.3.6-alpha...v0.3.7-alpha

## v0.3.6-alpha

## Highlights
- Add an experimental Random Tables document type.
- Windows desktop updates now launch through a helper that can continue after the app closes.

**Full Changelog**: https://github.com/jvonaesch/DungeonManager/compare/v0.3.5-alpha...v0.3.6-alpha

## v0.3.5-alpha

## Highlights
- Initiative cards without an initiative score stay in a separate section; dragging them into the turn order assigns a position.
- Undo history groups typing more naturally. Health changes are recorded when committed.
- Damage and healing controls are clearer, and panels close when you click outside them.
- JSON data-file options can be hidden in settings. The test suites are split into required and optional checks.

**Full Changelog**: https://github.com/jvonaesch/DungeonManager/compare/v0.3.4-alpha...v0.3.5-alpha

## v0.3.4-alpha

## Highlights
- On phones, initiative cards can be reordered by dragging, and the edit banner has a remove button.
- Desktop updates hand off to the installer more reliably and record logs.

**Full Changelog**: https://github.com/jvonaesch/DungeonManager/compare/v0.3.3-alpha...v0.3.4-alpha

## v0.3.3-alpha

## Highlights
- The phone banner works without a portrait, and the party name can be dragged to reorder it.
- Added a direct app-download link and buttons for creating files from the toolbar.
- Release checks now run once before packaging.

**Full Changelog**: https://github.com/jvonaesch/DungeonManager/compare/v0.3.2-alpha...v0.3.3-alpha

## v0.3.2-alpha

## Highlights
- Android and desktop in-app updates now have clearer progress, time limits, and error messages.
- On phones, use turn controls and an edit mode for initiative cards. The portrait banner and done control make editing clearer.
- Sticky headers and layout switching help keep the active file visible while playing.

**Full Changelog**: https://github.com/jvonaesch/DungeonManager/compare/v0.3.1-alpha...v0.3.2-alpha

## v0.3.1-alpha

## Highlights
- Add an ad-hoc icon for temporary party members or initiative participants.
- Drag stat sheets and parties onto initiative or party tabs and sidebar rows.

**Full Changelog**: https://github.com/jvonaesch/DungeonManager/compare/v0.3.0-alpha...v0.3.1-alpha

## v0.3.0-alpha

## Highlights
- Initiative now supports damage and healing tools, status-effect durations, per-turn resources, and participants who do not take turns.
- On phones, use turn controls and a rest menu from the bottom bar. The active participant scrolls into view when the turn changes.
- Add an entire party from an initiative stat-sheet list, and reorder spells and features on cards.
- Experimental automatic updates are available for the desktop and Android apps.

**Full Changelog**: https://github.com/jvonaesch/DungeonManager/compare/v0.2.3-alpha...v0.3.0-alpha

## v0.2.3-alpha

## Highlights
- Spell slots can recharge on a short rest.
- Party members now show concentration status, and status effects have a flask control.

**Full Changelog**: https://github.com/jvonaesch/DungeonManager/compare/v0.2.2-alpha...v0.2.3-alpha

## v0.2.2-alpha

## Highlights
- Create party files, add members, and open their stat sheets in tabs. Party cards now match the initiative view more closely.
- Stat sheets support collapsible spells and features, concentration controls, and custom short-rest spell-slot recovery.
- Search and import more Open5e content, including creatures, equipment, and magic items. Save stat sheets to the library for reuse.
- Move and multi-select files in the sidebar; links are updated when files or folders move.
- Rests, keyboard shortcuts, and clearer dice-roll results make common play actions easier.

**Full Changelog**: https://github.com/jvonaesch/DungeonManager/compare/v0.2.1-alpha...v0.2.2-alpha

## v0.2.1-alpha

## Highlights
- Search the D&D 5e SRD for spells, creatures, equipment, and packs, then import them into your campaign or library.
- Save and reuse stat sheets, and create browser-based campaigns that can later be saved to a folder.
- Use the phone layout and install the Android app, which includes a native folder picker.
- Stat sheets and initiative gain per-turn resource recharging, undoable round changes, and more equipment controls.
- The phone layout restores pull-to-refresh, and its layout and controls have been refined.

**Full Changelog**: https://github.com/jvonaesch/DungeonManager/compare/v0.1.0-alpha...v0.2.1-alpha

## v0.1.0-alpha

## Highlights
- Create character and creature stat sheets with skills, equipment, resources, portraits, and death saves. Undo and redo edits per file.
- Run encounters with an initiative tracker, concentration and death-save controls, timed effects, and resource tracking.
- Roll dice with common checks, custom dice, and a persistent roll history.
- Reuse features from campaign or global libraries. Run the app in a browser or install the desktop app on Windows, Linux, or macOS.
- Concentration checks can show a hint or open the dice roller, based on the configured behavior. Downed participants receive the appropriate concentration reminder.

**Full Changelog**: https://github.com/jvonaesch/DungeonManager/commits/v0.1.0-alpha
