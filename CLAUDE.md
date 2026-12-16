# Working on Dungeon Manager

- Product spec: `project.md`. Roadmap: `todo.md`. Docs: `docs/` (Obsidian vault, start at `docs/index.md`).
- **Always update the docs** in the same change as the code, following `docs/conventions/Documentation Guidelines.md` (unique page names, `[[wikilinks]]`, back-link to `[[index]]`).
- Tick off or add items in `todo.md` when work is done or discovered.
- Stack: see `docs/setup/Tech Stack.md`. Don't add new dependencies without approval; proposals go there.
- Before finishing a change run `npm run lint`, `npm run format:check`, `npm test` and `npm run build` (the same checks as CI).
- Add tests next to new logic (`*.test.ts`).
- UI: use the own icon set in `src/icons/` (see `docs/ui/Icons.md`) and the theme tokens in `src/styles/theme.css`; every transition must use `var(--duration)` so reduced motion works.
- **Deprecated doc types:** `tables` (Random Tables) and `spellList` (Spell List) files are deprecated (`deprecatedDataFileTypes` in `src/types/dataFile.ts`). They keep opening and saving, but don't add new features for them; build on the card index (`table` / `spell` cards) instead.
- File names in a folder must differ by more than letter case (Windows).
- `todo.md`: phases first, then the **Backlog** grouped by area. When you come across an optional new feature idea while working, add it to the **Suggested** section at the end of `todo.md` (one line, prefixed with its area) instead of building it; the user decides what moves into a phase.
- **Release notes (`release-notes.md`)**: every user-visible change (feature, fix, removal) gets a short line there in the same change; no internals, no refactors. The first line, `<!-- release-notes-base: <tag> -->`, names the latest release the notes were started after. **Before editing, compare it with the latest tag** (`git describe --tags --abbrev=0`): if they differ, a release happened since, the notes are old: clear everything below `## Notes`, set the base to the latest tag, then add your line. Edit existing lines instead of stacking: a change that is later undone or reworked within one release must not be listed at all (or only in its final form). Do not create a tag or release yourself. See `docs/setup/Desktop App.md#Release notes`.
