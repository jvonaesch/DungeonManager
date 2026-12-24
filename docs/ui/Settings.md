---
tags: [ui]
---
# Settings

Back to [[index]] · Code: `src/features/settings/` · Opened from the [[Window Layout#Toolbar|toolbar]]

Opened with the gear button in the toolbar, or in the [[Phone Layout]] with the gear button in the header of the files popup (`openSettings()` in `openSettings.ts`). By default (*Open settings in a tab*) it opens as a **Settings tab** in the active tile, like a file ([[Canvas and Tiles]]; a tab that is open already is brought to the front, and it stays in the saved layout). It has no card look there: it fills the tile with the background of the other tabs, the body is at most 640px plus the topic column wide and centred, and the topic column only shows when the tile is at least 760px wide (a container query on `.settings--panel`). Phones, and the setting turned off, get the modal dialog (`SettingsDialog`, native `<dialog>`), which closes with the × button, `Esc` or a click on the backdrop. Both render the same `SettingsContent`; their tab and panel ids get their own prefix, since both are mounted.

## Tabs

The sections are tabs below the header: **Appearance**, **Play**, **Files**, **App** and **Extensions**. Each tab groups its settings by sub-topic (`Group` in `SettingsDialog.tsx`: a small title, groups set off by separators; while searching, groups without a match disappear). Only the chosen tab's settings show; click a tab, or move between them with the arrow keys, `Home` and `End` once a tab has focus (WAI-ARIA tabs pattern: `role="tablist"`, `tab`, `tabpanel`). The dialog remembers the last tab until the page reloads and opens on Appearance after that.

All panels stay mounted (their state is kept), only the shown one takes room. The dialog has a **fixed size** (44rem high, at most the window, and 480px for the body plus the index column in wide windows) whatever the tab, so it never jumps; a short tab leaves empty space inside the panel area, a long one scrolls. The header, tabs and *Reset to defaults* stay in place; only the panels scroll when the window is too short (`.settings--tabbed` in `global.css`).

## Search

The search box above the tabs filters the settings of **all** tabs at once: while it holds text the tabs are replaced by the matching settings, grouped under their tab's name (the label, the hint and the choices are searched, every word must occur). Escape clears it (a second Escape closes the dialog). `matchesSearch()` in `SettingsDialog.tsx`.

## Colour themes

*Appearance → Colour theme* chooses the look of the app on top of light / dark: **Default** (the slate look), **LoFi** (id `futuristic`, formerly *Futuristic*) (cyberpunk: violet-black glass with neon pink and cyan, yellow crits, square corners, condensed and monospace system fonts at a slightly smaller size so the text looks as big as in the other themes; `theme.css`, `data-color-theme="futuristic"`) or an **imported** theme. *Import theme…* reads a JSON file (`{ "name", "dark": {…}, "light": {…}, "shared": {…} }`; colour tokens such as `bg`, `surface`, `text`, `mana-1`, and the shared `font-body`, `font-heading`, `radius` and `stroke` (border width); *Download an example theme* saves one). JSON rather than CSS: only known tokens with safe values are kept, so a theme file can change colours, fonts and corners but cannot restyle or load anything else (`parseThemeFile()` in `themes.ts`). Imported themes are saved with the settings (`customThemes`), *Remove “Name”* deletes the chosen one; a theme that is gone falls back to Default. The rules of an imported theme are written to `<style id="dm-custom-theme">` by `useApplyPreferences()`. **Ready-made themes** (`PRESET_THEMES`: Ink, SciFi, Ember, Deep sea, Amethyst, Cyber) are listed in the chooser as Default, Ink, SciFi, LoFi, the rest, Cyber last; **SciFi** is clean and monochrome (steel grays, light sans fonts, barely rounded corners); Cyber is a flashy, blocky theme: bright cyan base with soft light yellow surfaces, saturated yellow blocks, magenta accents and black text (frames and accents a touch less saturated than pure neon) (dark mode uses the same scheme at night: in saturated tints: cyan-black base, olive surfaces, wine-red blocks, pink frames, full neon yellow and cyan accents; light mode's yellow is a touch softer than pure neon), italic titles, thick neon turquoise and magenta frames (`stroke`), square corners, condensed fonts and a flat (gradient-free) default picture (a rule for `preset-cyber` in `theme.css`). *Right-click* one to download it as a theme file to start an own theme from. **Fonts**: with an imported theme chosen, *Import font…* stores a .woff2/.woff/.ttf/.otf file (up to 400 KB) inside the theme as a data URL (`fonts: [{ family, data }]`, validated by `parseThemeFile()`, written as `@font-face` by `themeCss()`), so it works offline and travels with the theme file; *Use for text* / *Use for headings* set `font-body` / `font-heading`. High contrast still applies on top of a theme. See [[Visual Style#Colour themes]].

## Options

| Tab | Setting | Values | Default | Effect |
| --- | --- | --- | --- | --- |
| Appearance | Theme | System / Light / Dark | System | `data-theme`, see [[Visual Style#Theme tokens]] |
| Appearance | Contrast | System / Normal / High | System | `data-contrast`, see [[Visual Style#Accessibility]] |
| Appearance | Motion | System / Full / Reduced | System | `data-motion`, see [[Visual Style#Accessibility]] |
| Play | Sheets and initiative open in | View mode / Edit mode | View mode | Mode of new [[Stat Sheet View]] and [[Initiative View]] tabs (newly created stat sheets always open in edit mode), see [[Stat Sheet View#Modes]] and [[Initiative View#Modes]] |
| Play | Show un-set proficiencies on characters | on / off | on | Lists saving throws and skills without proficiency in view mode; each sheet can override it, see [[Stat Sheet View#Un-set proficiencies]] |
| Play | Show notes on sheets, encounters and parties | on / off | on | The Notes panel at the bottom of [[Stat Sheet View#Notes|stat sheets]], [[Initiative View#Notes|initiative files]] and [[Party View#Notes|parties]]; off hides the panel and keeps the text in the file |
| Play | Show front matter in notes | on / off | off | Shows a note's front matter as a table at the top of its rendered view, see [[Text View#Picture and tags]] |
| Play | Show un-set proficiencies on creatures | on / off | off | The same for creature sheets |
| Play | Animate dice rolls | on / off | on | Shuffles the numbers for ~0.5 s in the [[Dice Roller]]; always off when motion is reduced |
| Play | Rolling a hit die uses it up | on / off | on | Pressing the roll button of a hit die on a sheet takes one die from the dice left ([[Stat Sheet View#Hit dice]]) |
| Play | Always use the full dice popup | on / off | off | Random table rolls open the full [[Dice Roller]] instead of the [[Dice Roller#Simple popup|simple popup]] |
| Play | Keep rolling until stopped | on / off | off | The dice keep shuffling until `Enter` or **Stop** is pressed ([[Dice Roller#Behaviour]]); needs dice animation and full motion |
| Play | Show the minus sign of healing rolls | on / off | off | Negative damage rolls (`-1d8-4`) heal; they show as a green button without the sign unless this is on ([[Dice Roller#Healing rolls]]) |
| Play | Roll history | on / off | off | Lists recent rolls in the dice popup, kept across reloads ([[Dice Roller#Roll history]]) |
| Play | Ask about proficiency when adding an attack roll from an item | Off / Not proficient / Always | Not proficient | A popup asks whether the character is proficient when adding an attack from an item's menu ([[Stat Sheet View#Attacks from items]]) |
| Play | Remove expired status effects | on / off | off | Status effects with a duration are removed when their rounds run out as the [[Initiative View]] moves forward a round, instead of only being marked expired (see [[Status Effect Durations#Expiry]]) |
| Play | Initiative columns | on / off | off | Lists the [[Initiative View]] cards in several columns on wide tiles (at least 560 px per card) instead of one |
| Play | Concentration saves | Popup / Hint / Off | Hint | What happens when a concentrating participant takes damage, see [[Initiative View#Concentration saves]] |
| Play | Death saves: rolls on a dying character's turn and failures from damage at 0 HP | Popup / Hint / Off | Hint | Popup opens the dice roller with the death save on a dying character's turn and marks failures from damage at 0 HP (and massive damage) right away; Hint shows both as a glowing hint on the participant first; Off does neither. See [[Initiative View#Death saves]] |
| Files | Show file type icons in the file tree | on / off | on | Each file in the [[Window Layout#Sidebar|sidebar]] gets the icon of its type ([[Icons]]); only `.json` files are read to find it |
| Files | Show images in the file tree | on / off | off | Shows portraits and other images in the [[Window Layout#Sidebar|sidebar]] |
| Files | Save automatically | on / off | on | Off: edits are only saved with Ctrl+S (Cmd+S), see [[Documents#Saving]]. Ctrl+S always saves right away |
| Files | Rename files with their documents | on / off | on | Changing the name at the top of a stat sheet, initiative, party or tables file renames its file too, links included; see [[Documents#Document titles]] |
| Files | Undo history | Off / 5 / 20 / 50 files | 20 files | How many files remember their edits for Ctrl+Z / Ctrl+Y; the file edited longest ago is forgotten first. See [[Documents#Undo and redo]] |
| Files | Always open files in a new tab | on / off | off | Files from the sidebar open in a new tab even without Ctrl+Shift; off: they replace the active tab. Ctrl+Shift + click always opens a new tab, see [[Canvas and Tiles#Opening files]] |
| Files | Open settings in a tab | on / off | on | `settingsAsTab`: the gear button opens the settings as a *Settings* tab in the active tile instead of the dialog; phones keep the dialog |
| Files | Open the library in a tab | on / off | on | The toolbar's *Library* button (and links that open the library) open it as a *Library* tab in the active tile instead of the popup; an open tab is focused. Phones keep the popup; turn it off to always get the popup (a saved *off* from before the default changed was switched on once), see [[Library#Library as a tab]] |
| Files | Link entries dragged from the library | on / off | on | Features, spells and items dragged out of the [[Library#Dragging entries|library tab]] stay linked to their library entry (synced, falling back to the library); off: plain copies. Tables are always copies. The SRD drop has its own setting below |
| Files | Dragging SRD entries into files | Ask / Store / File / Library | Ask | What dropping an SRD search result on a card index, a stat sheet or a spell list does: ask in a popup, store it in the file, create a file (items, creatures) or save it to the campaign library and link it. SRD creatures added to an initiative or party (dropped, or *From library*) follow it too: *File* creates a linked stat sheet, *Store* adds copies, *Library* saves it to the campaign library and adds copies, *Ask* asks. The *Always do this* switch of both popups sets it. See [[Drag and Drop#Public content (SRD, Open5e)]], [[SRD Import#Dragging]] |
| Files | Show JSON data options | on / off | off | Shows the JSON data actions in menus, today *Show JSON source* in the [[Canvas and Tiles#Tile menu|tile menu]]. Turning it off switches tabs that show the JSON source back to their view. Files with schema problems still open as source ([[Documents#Document panel]]) |
| Files | Reset example campaign… | button | | Asks, then restores the bundled example campaign to its original files (edits, notes, libraries and tabs of the example are replaced) and opens it; a campaign that is open is closed. Same as *Reset example campaign* in the campaign menu, which asks too. Disabled where the browser has no private storage. Code: `exampleReset.ts` |
| App | Enable experimental features | on / off | off, except in the latest preview build | Turns on features that are still being tried out. There are none at the moment (the [[Card Index View|card index]] and the [[Spell List View|spell list]] are core now), so it changes nothing today. See [[#Experimental features]] |
| App | Install app, app downloads | button, link | | *Install app* only while the browser offers installing; otherwise a hint, see [[PWA and Release#Install]]. Below it a link *Desktop and Android apps on GitHub* to the [releases page](https://github.com/jvonaesch/DungeonManager/releases) (opens in the browser). The [[Desktop App]] hides these two |

## Game system

The first group of the **Play** tab (`GameSystemGroup` in `SettingsDialog.tsx`, see [[Game Systems]]):

- **Default for new campaigns** (`defaultSystem`, default `dnd5e`): what the *Create a campaign* form starts with. Existing campaigns are not changed; a campaign without `campaign.json` stays D&D 5e.
- **This campaign** (only with a campaign open): its system. Changing it writes `.dungeon-manager/campaign.json` (when the campaign can be written) and changes no other file.
- **Extensions**: a switch per extension that does not provide the campaign's system (e.g. the D&D 5e SRD search in a Generic campaign), and a note when the campaign names a system that is not installed.
- The licence notes of the active extensions (SRD 5.2 CC BY 4.0, DRAW STEEL Creator License).

Experimental built-in systems are offered only while experimental features are on; a campaign that already uses one keeps it. Imported extensions such as [[Draw Steel]] are not gated: importing is the opt-in.

## Extensions

The **Extensions** tab (`ExtensionsSettings` in `SettingsDialog.tsx`) shows one card per extension (`.extension-card`, styled like the cards of a stat sheet on the bright surface colour), in two groups:

1. **First-party extensions**: D&D 5e (*Built in*, no buttons; campaigns switch it off by their game system, [[#Game system]]), then every known first-party extension, imported or not: its version and switch when imported (*Not installed* otherwise), its description, load errors, the update state, and the buttons *Download* / *Update to …* (from its GitHub releases), *Remove* and *Releases*. See [[External Extensions#First-party extensions]].
2. **Other extensions**: *Import extension…* (picks a `.dmext` file; the file picker accepts only `.dmext`, so on a phone it no longer filters for JSON files, asks first because an extension is code that runs with the app's access; a newer version replaces the old one and keeps its switch), messages and errors, then a card for every other imported extension with its switch and *Remove*.

A loaded extension's card also lists its creature sources with their stored data (`ExtensionSources`, the shared `SourceDataControls`): how many creatures are on the device, *Download the standard …* / *Update standard data*, *Import files…*, *Remove N stored* ([[Creature Sources#Getting the data]]).

Switching an extension off or removing it takes it out of the registry at once; campaigns of its system fall back to Generic until it is back. Where extensions cannot be kept (no IndexedDB, see [[External Extensions]]) the tab says so and offers no import or download.

## Experimental features

*Enable experimental features* (`enableExperimental`, in the App tab, also in the [[Desktop App]]) switches all experimental features on together. The saved value is `true`, `false` or `null`:

- `null` (the default, also after *Reset to defaults*) follows the build: **off** on the stable site and in the apps, **on** in the always-latest preview build. "Latest build" means the build that [[PWA and Release#Latest preview]] publishes at `/latest/` with `VITE_BUILD_BRANCH` and `VITE_BUILD_COMMIT` set (`readBuildInfo()` in `app/preview/buildInfo.ts`, the same condition that shows the *Latest build* label). The stable site and `/latest/` share one origin and so one `localStorage`; keeping the default as `null` means the build default applies to each until you choose.
- Touching the switch saves an explicit choice that wins in every build.

Code: `settings/experimental.ts` (`EXPERIMENTAL_TYPES`, `useExperimentalEnabled()`, `experimentalEnabledNow()`). `EXPERIMENTAL_TYPES` is empty now: the card index left it when it became core, and spell lists and random tables are core too (they are only no longer offered when creating files, see [[Spell List View]]). A new experimental document type is added to `EXPERIMENTAL_TYPES`; the document panel then shows a notice instead of its view while the features are off, and the new-file entries can check `isExperimentalType`. Files stay untouched while the features are off.

"Reset to defaults" restores all values, in every tab.

## State and persistence

- `settingsStore.ts`: a zustand store with the `persist` middleware, saved in `localStorage` under `dm-settings` (versioned; version 4 flips the first version of the experimental setting, `disableExperimental`, into `enableExperimental`; version 2 moves a saved *Concentration saves: Popup* from version 1, the old default, to the new default *Hint*).
- `preferences.ts`: `resolvePreferences()` combines settings with the OS preferences (`prefers-color-scheme`, `prefers-contrast`, `prefers-reduced-motion`, watched live). `useApplyPreferences()` writes the result to `<html>`; `useResolvedPreferences()` gives components the effective values.
- Settings are per browser/device, not per campaign. Campaign-specific settings may come later and would live in the [[Campaign Vault]].

## Related
- [[Visual Style]]
- [[Window Layout]]
- [[Documents]]

The dialog itself never scrolls: only the panels do (`.settings--tabbed` has `overflow: hidden` and a maximum height of the window), so there is no second scroll bar or empty space below the footer.

**Topic index.** In windows at least 960px wide, the dialog gets a slim **column on the left of its body** (`.settings__index-column`, under the header, which spans both) listing the groups of the shown tab; each entry scrolls its group into view. The main part (`.settings__main`: search, tabs, panels, footer) keeps its width, and the dialog as a whole, index included, stays centred. The column is always there in wide windows (every tab has at least one group, App has *Experiments* and *Install*); narrower windows don't draw it.
