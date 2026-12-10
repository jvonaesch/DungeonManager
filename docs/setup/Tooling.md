---
tags: [setup]
---
# Tooling

Back to [[index]] · Libraries are listed in [[Tech Stack]].

## Scripts

| Command | What it does |
| --- | --- |
| `npm run lint` | ESLint over all TypeScript files and the Node scripts in `desktop/` and `scripts/` (`eslint.config.js`). |
| `npm run format` | Format all files with Prettier. |
| `npm run format:check` | Check formatting without changing files (used in CI). |
| `npm test` | Run all tests once with Vitest. |
| `npm run test:watch` | Re-run tests on change. |
| `npm run typecheck` | Type-check only. |
| `npm run build` | Type-check and build, including the PWA files. |

## Linting

`eslint.config.js` (flat config) combines `@eslint/js` recommended, `typescript-eslint` recommended, `eslint-plugin-react-hooks` and `eslint-plugin-react-refresh`. `eslint-config-prettier` turns off rules that clash with Prettier. The plain JavaScript in `desktop/` (Electron main process) and `scripts/` is linted with `@eslint/js` recommended and Node globals.

## Formatting

`.prettierrc.json`: single quotes, 120 character lines, trailing commas. `.prettierignore` skips Markdown (the docs are formatted by hand for Obsidian), the example campaign and build output. `.editorconfig` sets UTF-8, LF and 2-space indentation for all editors.

## Tests

- Runner: **Vitest**, configured in the `test` block of `vite.config.ts` with the `jsdom` environment.
- `src/test/setup.ts` loads `@testing-library/jest-dom` matchers (`toBeInTheDocument()` etc.).
- Tests live next to the code they test: `name.test.ts` for logic, `Name.test.tsx` for components.
- Import `describe`, `it`, `expect` from `vitest` explicitly (no globals).

Current tests cover dice rolling ([[Dice Roller]]), ability modifiers ([[Stat Sheet Format]]), turn order ([[Initiative Format]]) the sidebar file tree ([[Window Layout#Sidebar]]), and the desktop app's asset paths and icon files ([[Desktop App]]; `desktop/*.test.mjs`, `scripts/*.test.mjs`).

## CI

The checks live in one reusable workflow, `.github/workflows/test.yml`: `npm ci`, `npm audit --audit-level=high` (fails on high or critical vulnerabilities in the dependencies), lint, format check, tests, build, with a 15 minute time limit. It has no trigger of its own; the other workflows call it so that every check runs **once** per push, pull request or tag:

| Event | Checks (`test.yml`) run in | Then |
| --- | --- | --- |
| Pull request | CI | Desktop and Android, when the PR touches their paths, only package (plus the desktop installer smoke tests); they don't repeat the checks. |
| Push to `main` | CI | CI deploys to GitHub Pages by calling `deploy.yml` with `skip-tests` ([[PWA and Release#Deploying]]). |
| Version tag / Release by hand | Release (`check` job) | Desktop and Android are called with `skip-tests` and only package. |
| Desktop, Android or Deploy run by hand | that workflow's `test` job | The packaging or deploy job waits for the checks. |

The packaging jobs still run their own `npm run build` (or `npm run android:sync`, or the Pages build with `--base`), because that output is what they ship; only the check runs are shared.

`.github/workflows/ci.yml` runs on every push to `main` and on pull requests and calls `test.yml`. When the audit step fails, try `npm audit fix`; if a package pins a vulnerable range, add an `overrides` entry in `package.json` and document it in [[Tech Stack]]. `npm ci` needs a `package-lock.json` that matches `package.json`, so commit the lock file after every `npm install`.

The workflows use the Node 24 versions of the GitHub actions (`actions/checkout@v7`, `actions/setup-node@v7`, `actions/upload-artifact@v7`, `actions/download-artifact@v8`, `actions/upload-pages-artifact@v5`, `actions/deploy-pages@v5`); the Node 20 ones are deprecated on GitHub's runners.

`.github/workflows/desktop.yml` builds the desktop packages for Windows, Linux and macOS when started by hand or on a version tag, see [[Desktop App#Releasing]]. `.github/workflows/release.yml` publishes a GitHub release: it calls the Desktop and Android workflows to build (without their checks, `skip-tests: true`), runs `test.yml` once beside them, then attaches the packages.

## Editor

`.vscode/extensions.json` recommends the ESLint, Prettier and Vitest extensions for VS Code.

## Related
- [[Getting Started]]
- [[Project Structure]]
