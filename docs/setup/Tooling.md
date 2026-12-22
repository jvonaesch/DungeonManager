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
| `npm test` | Run all tests (both suites) once with Vitest. Run this before finishing a change. |
| `npm run test:mandatory` | Run the mandatory suite only (logic tests), as CI does. |
| `npm run test:voluntary` | Run all tests and write a JSON report to `test-results/voluntary.json`. |
| `npm run test:report` | Summarise that report by feature area (which features broke). |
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

### Test suites

The tests are split into two Vitest projects (`test.projects` in `vite.config.ts`), by file name:

| Suite | Files | What it covers | Where it runs |
| --- | --- | --- | --- |
| **Mandatory** (`core`) | `*.test.ts`, `*.test.mjs` | Logic: dice and notation, stat sheet maths, turn order, data file formats, stores, saving, undo, file references, SRD parsing, the desktop updater and the build and release scripts. | Every CI run (pull requests, pushes to `main`), the Pages deploy, releases and Desktop/Android runs by hand, inside `test.yml`. A failure blocks the merge, deploy or release. |
| **Voluntary** (`ui`) | `*.test.tsx` | Components rendered in jsdom: the Initiative, Stat Sheet, Party and Dice Roller views, dialogs, the file tree, window layout. Most of the test time. | The **Voluntary tests** workflow (`.github/workflows/voluntary-tests.yml`): by hand on any branch, and every night at 02:30 UTC on `main`. It never blocks anything. |

The Voluntary tests workflow runs **both** suites and writes a report to the run's summary page (`scripts/test-report.mjs`): every area of the app (Initiative, Stat Sheet, Campaign folders, …) with ✅ or ❌, and for each broken area the failing tests with their first error line. Areas are the folders under `src/features/` and `src/app/`, plus `src/types`, `desktop` and `scripts`; give a new folder a readable name in `AREA_NAMES`.

When to run what:

- **While working**: `npm test` (both suites, about 30 seconds). That is what CLAUDE.md asks for before finishing a change.
- **Pull requests**: nothing to do; CI runs the mandatory suite. If the PR changes a view, a dialog or the layout, start *Actions → Voluntary tests → Run workflow* on the PR's branch before merging, since CI no longer runs the component tests.
- **Before a release**: run Voluntary tests on `main` (or check that last night's run is green), because the Release workflow only runs the mandatory suite.
- **Something looks broken in the app**: open the latest Voluntary tests run; its summary says which feature broke.

A new test goes in the suite its file name picks: put logic in a `.test.ts` next to the code so it is mandatory; keep rendering tests in `.test.tsx`.

Current tests cover dice rolling ([[Dice Roller]]), ability modifiers ([[Stat Sheet Format]]), turn order ([[Initiative Format]]) the sidebar file tree ([[Window Layout#Sidebar]]), and the desktop app's asset paths and icon files ([[Desktop App]]; `desktop/*.test.mjs`, `scripts/*.test.mjs`).

## CI

The checks live in one reusable workflow, `.github/workflows/test.yml`: `npm ci`, `npm audit --audit-level=high --omit=dev` (fails on high or critical vulnerabilities in the production dependencies; see [[Tech Stack]] for why dev tools are excluded), lint, format check, the mandatory test suite ([[#Test suites]]), build, with a 15 minute time limit. It has no trigger of its own; the other workflows call it so that every check runs **once** per push, pull request or tag:

| Event | Checks (`test.yml`) run in | Then |
| --- | --- | --- |
| Pull request | CI | Desktop and Android, when the PR touches their paths, only package (plus the desktop installer smoke tests); they don't repeat the checks. |
| Push to `main` | CI | CI deploys to GitHub Pages by calling `deploy.yml` with `skip-tests` ([[PWA and Release#Deploying]]). |
| Push to another branch | none | Nothing is deployed from other branches (the `github-pages` environment only accepts `main`); the pull request's CI run has the checks. |
| Version tag / Release by hand | Release (`check` job, first) | Desktop and Android wait for it (`needs: check`), are called with `skip-tests` and only package the build the check job kept (`web-dist`). |
| Desktop, Android or Deploy run by hand | that workflow's `test` job | The packaging or deploy job waits for the checks. |

The packaging jobs still run their own `npm run build` (or `npm run android:sync`, or the Pages build with `--base`), because that output is what they ship; only the check runs are shared. The exception is the Release workflow: `test.yml` is called with `upload-dist: true`, which keeps its build as the artifact `web-dist` (1 day), and the Desktop and Android workflows are called with `dist-artifact: web-dist`, so the four desktop packages and the APK package that one build instead of building the web app five more times.

`.github/workflows/ci.yml` runs on every push to `main` and on pull requests and calls `test.yml`. When the audit step fails, try `npm audit fix`; if a package pins a vulnerable range, add an `overrides` entry in `package.json` and document it in [[Tech Stack]]. `npm ci` needs a `package-lock.json` that matches `package.json`, so commit the lock file after every `npm install`.

The workflows use the Node 24 versions of the GitHub actions (`actions/checkout@v7`, `actions/setup-node@v7`, `actions/upload-artifact@v7`, `actions/download-artifact@v8`, `actions/upload-pages-artifact@v5`, `actions/deploy-pages@v5`); the Node 20 ones are deprecated on GitHub's runners.

`.github/workflows/voluntary-tests.yml` runs all tests by hand and nightly and reports which features broke ([[#Test suites]]).

`.github/workflows/desktop.yml` builds the desktop packages for Windows, Linux and macOS when started by hand or on a version tag, see [[Desktop App#Releasing]]. `.github/workflows/release.yml` publishes a GitHub release: it calls the Desktop and Android workflows to build (without their checks, `skip-tests: true`), runs `test.yml` once **before** them (they `need` it, so a failing check stops the release before any package runner starts), then attaches the packages. The mandatory suite stays the only suite in the release; the voluntary UI tests run in their own workflow.

## Editor

`.vscode/extensions.json` recommends the ESLint, Prettier and Vitest extensions for VS Code.

## Related
- [[Getting Started]]
- [[Project Structure]]
