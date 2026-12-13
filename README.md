

# Dungeon Manager

> **AI disclaimer**: Large parts of this project were built with AI! 

A *Dungeons & Dragons* companion app for the table: stat sheets, initiative tracking, parties and dice rolls, stored as plain JSON in a campaign folder on your own device. Built with React, released as a website, as an installable offline PWA, as a desktop app for Windows, Linux and macOS, and as an Android app.

> **Status:** in active development and usable at the table. See the [roadmap](todo.md) for what is next.

## Features

- **Campaign folders**: like an Obsidian vault, each campaign is a folder of JSON files you own. Open files autosave, with undo and redo per file and outside changes picked up. Browsers without folder access keep campaigns in their own storage and export them as a .zip.
- **Stat sheets** for characters and creatures, with an edit mode, a play-time view mode and portraits: saves, skills, equipment with unpackable packs, collapsible features, attacks, spell slots and spells with their casting details, custom resources such as ki points, death saves and inspiration. Press *Concentrate* on a spell to concentrate on it; *Short rest* and *Long rest* buttons restore what recharges.
- **Initiative tracker** for encounters: turn order, HP with damage and healing, status effects with durations, concentration saves, and characters kept in sync with their stat sheets while creature copies (Goblin 1, Goblin 2) track their own HP.
- **Parties**: a panel listing stat sheets with their HP, spell slots and resources, with group rests. Drop a whole party into an initiative.
- **Item**: one item as a file; item cards and stat sheet items can follow it.
- **Card Index**: one list of cards of any kind (tables, spells, features, items, stat sheets), with item library; existing **Spell List** and **Random Tables** files keep working, but new ones are no longer offered.
- **Random Tables**: roll tables as cards; each is rolled with a die that has as many sides as the table has rows (or a die of its own), and the result is highlighted.
- **Text notes**: markdown files in the campaign folder, rendered with Obsidian-style `[[links]]` by file name and links relative to the campaign folder; raw HTML is never run.
- **Clickable rolls** with a dice popup: typed notation, mixed dice, advantage and disadvantage, keep highest or lowest, `x` for the previous bonus, per-campaign common rolls and a roll history.
- **Library** of features, spells and whole stat sheets per campaign and across campaigns. It searches the D&D 5e SRD (2014 and 2024 rules) for feats, class features, invocations, backgrounds, spells, equipment, magic items and creatures, and Open5e for A5e and other third-party feats, backgrounds, spells, creatures, equipment and magic items.
- **Tiles and tabs** to arrange several sheets and encounters side by side; keyboard shortcuts for turns (N, P) and rests (Shift+S, Shift+L).
- **Phone layout** with one tab and floating buttons, and an **Android app** that opens real folders through Android's folder picker.
- Calm slate **dark** and **light** modes that respect contrast and motion preferences.

## Quick start

Requires Node.js 22.12 or newer.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in dist/
npm run lint     # ESLint
npm test         # Vitest
npm run format:check   # Prettier
npm run desktop:dist   # portable desktop app for this system in release/
npm run android:sync   # build and copy the web app into the Android project
```

The desktop app bundles its own browser (Electron): on Windows run the setup wizard (`…-setup.exe`), or unpack the archive and start it or run its install script to install it into your apps folder with shortcuts, an uninstaller and in-place updates. See [docs/setup/Desktop App.md](docs/setup/Desktop%20App.md). The Android APK comes from the *Android* workflow or a release, see [docs/setup/Android App.md](docs/setup/Android%20App.md).

## Repository layout

| Path | Contents |
| --- | --- |
| `src/` | React + TypeScript source (`app/` shell, `features/` per domain, `types/` data schemas) |
| `desktop/` | Electron shell of the desktop app |
| `android/` | Capacitor project of the Android app |
| `docs/` | Documentation, an Obsidian vault. Start at [docs/index.md](docs/index.md). |
| `examples/` | A sample campaign folder |
| `project.md` | Product specification |
| `todo.md` | Roadmap |

## Documentation

Open `docs/` as a vault in [Obsidian](https://obsidian.md), or read it on GitHub starting from [docs/index.md](docs/index.md). The docs are updated together with every change.

## SRD and third-party content

The SRD search fetches data from the [D&D 5e API](https://www.dnd5eapi.co) on demand, and third-party content from [Open5e](https://open5e.com); no rules text is bundled with the app. Open5e content is published by its publishers under the Open Game License 1.0a or Creative Commons licences, as stated in each document, and imported entries name their book.

This work includes material from the System Reference Document 5.1 ("SRD 5.1") by Wizards of the Coast LLC, available at https://dnd.wizards.com/resources/systems-reference-document, and from the System Reference Document 5.2 ("SRD 5.2") by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.1 and SRD 5.2 are licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.
