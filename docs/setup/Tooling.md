---
tags: [setup]
---
# Tooling

Back to [[index]] · Libraries are listed in [[Tech Stack]].

## Scripts

| Command | What it does |
| --- | --- |
| `npm run lint` | ESLint over all TypeScript files (`eslint.config.js`). |
| `npm run format` | Format all files with Prettier. |
| `npm run format:check` | Check formatting without changing files (used in CI). |
| `npm test` | Run all tests once with Vitest. |
| `npm run test:watch` | Re-run tests on change. |
| `npm run typecheck` | Type-check only. |
| `npm run build` | Type-check and build, including the PWA files. |

## Linting

`eslint.config.js` (flat config) combines `@eslint/js` recommended, `typescript-eslint` recommended, `eslint-plugin-react-hooks` and `eslint-plugin-react-refresh`. `eslint-config-prettier` turns off rules that clash with Prettier.

## Formatting

`.prettierrc.json`: single quotes, 120 character lines, trailing commas. `.prettierignore` skips Markdown (the docs are formatted by hand for Obsidian), the example campaign and build output. `.editorconfig` sets UTF-8, LF and 2-space indentation for all editors.

## Tests

- Runner: **Vitest**, configured in the `test` block of `vite.config.ts` with the `jsdom` environment.
- `src/test/setup.ts` loads `@testing-library/jest-dom` matchers (`toBeInTheDocument()` etc.).
- Tests live next to the code they test: `name.test.ts` for logic, `Name.test.tsx` for components.
- Import `describe`, `it`, `expect` from `vitest` explicitly (no globals).

Current tests cover dice rolling ([[Dice Roller]]), ability modifiers ([[Stat Sheet Format]]), turn order ([[Initiative Format]]) and the sidebar file tree ([[Window Layout#Sidebar]]).

## CI

`.github/workflows/ci.yml` runs on every push to `main` and on pull requests: `npm ci`, lint, format check, tests, build. `npm ci` needs a `package-lock.json` that matches `package.json`, so commit the lock file after every `npm install`.

## Editor

`.vscode/extensions.json` recommends the ESLint, Prettier and Vitest extensions for VS Code.

## Related
- [[Getting Started]]
- [[Project Structure]]
