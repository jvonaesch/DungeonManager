---
tags: [setup, decisions]
---
# Tech Stack

Back to [[index]].

## In use

| Tool | Why |
| --- | --- |
| **React 19** | Required by the project spec (`project.md`). |
| **TypeScript** | The app is built around JSON data files with fixed schemas ([[Data Files]]); types catch schema mistakes early. |
| **Vite 8** | The standard React build tool (Create React App is deprecated). Fast dev server, simple PWA plugin. |
| Plain CSS + CSS variables | Theme tokens for light/dark mode, see [[Visual Style]]. Kept dependency-free until a styling choice is approved. |

## Proposed, awaiting approval

These are suggestions only and are **not installed**. Approve or reject each one; the roadmap (`todo.md`, Phase 0) tracks the decision.

| Area | Proposal | Why it helps | Alternatives |
| --- | --- | --- | --- |
| PWA | `vite-plugin-pwa` | Generates the manifest and service worker; offline support with little config. | Hand-written service worker |
| State | `zustand` | Small global store for open campaign, tabs and layout without Redux boilerplate. | React context, Redux Toolkit |
| Tiles & tabs | `dockview` or `flexlayout-react` | Ready-made VS Code-style split tiles, tab drag & drop and layout serialization for the [[Canvas and Tiles]]. | `react-resizable-panels` + own tab logic |
| Schema validation | `zod` | Validate JSON files when loading and derive TypeScript types from one schema ([[Data Files]]). | `valibot`, `ajv` (JSON Schema) |
| File access | `browser-fs-access` | File System Access API with fallbacks for Firefox/Safari ([[Campaign Vault]]). | Direct API use |
| Persistence | `idb-keyval` | Store folder handles and recent campaigns in IndexedDB. | Raw IndexedDB |
| Drag & drop | `@dnd-kit/core` | Moving files in the tree, reordering initiative. | `react-dnd` |
| Icons | `lucide-react` | Consistent flat icon set to replace the placeholder glyphs. | `react-icons` |
| Testing | `vitest` + `@testing-library/react` | Native to Vite; unit tests for dice, modifiers, turn order. | Jest |
| Code quality | ESLint (`typescript-eslint`, `eslint-plugin-react-hooks`) + Prettier | Consistent style, catches hook mistakes. | Biome |
| Routing | none for now | The app is a single window; add `react-router` only if needed. | |

## Related
- [[Getting Started]]
- [[Project Structure]]
