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
