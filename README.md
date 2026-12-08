

# Dungeon Manager

> **AI disclaimer**: Large parts of this project were built with AI! 

A *Dungeons & Dragons* companion app for the table: stat sheets, initiative tracking and dice rolls, stored as plain JSON in a campaign folder on your own device. Built with React, released as a website, as an installable PWA and as a portable desktop app for Windows, Linux and macOS.

> **Status:** early development. Campaign folders, tiles and tabs, stat sheets and the dice roller work; the initiative tracker is next. See the [roadmap](todo.md).

## Features

- **Campaign folders**: like an Obsidian vault, each campaign is a folder of JSON files you own.
- **Stat Sheets** for characters and creatures, with an edit mode, a play-time view mode and portraits.
- **Clickable rolls** with a dice popup: typed notation, mixed dice, advantage/disadvantage, keep highest/lowest, roll history.
- **Tiles and tabs** to arrange several sheets side by side.
- **Initiative tracker** for HP, status effects, concentration and turn order *(planned)*.
- Calm slate **dark** and **light** modes that respect contrast and motion preferences.

## Quick start

Requires Node.js 22.12 or newer.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in dist/
npm run lint     # ESLint
npm test         # Vitest
npm run desktop:dist   # portable desktop app for this system in release/
```

The desktop app bundles its own browser (Electron): on Windows run the setup wizard (`…-setup.exe`), or unpack the archive and start it or run its install script to install it into your apps folder with shortcuts, an uninstaller and in-place updates. See [docs/setup/Desktop App.md](docs/setup/Desktop%20App.md).

## Repository layout

| Path | Contents |
| --- | --- |
| `src/` | React + TypeScript source (`app/` shell, `features/` per domain, `types/` data schemas) |
| `desktop/` | Electron shell of the desktop app |
| `docs/` | Documentation, an Obsidian vault. Start at [docs/index.md](docs/index.md). |
| `examples/` | A sample campaign folder |
| `project.md` | Product specification |
| `todo.md` | Roadmap |

## Documentation

Open `docs/` as a vault in [Obsidian](https://obsidian.md), or read it on GitHub starting from [docs/index.md](docs/index.md). The docs are updated together with every change.
