---
tags: [ui]
---
# Phone Layout

Back to [[index]] · Code: `src/app/layout/phoneLayout.ts`, `usePhoneLayout.ts`, `PhoneBar.tsx`, `useViewShortcutState.ts`, `src/features/workspace/PhoneTileMenu.tsx`, `Sidebar.tsx` (popup mode), `src/features/workspace/workspaceStore.ts` (one tab), `src/styles/phone.css`

On small screens (window narrower than **700 px**, `PHONE_QUERY` in `phoneLayout.ts`) the [[Window Layout]] changes:

```text
┌──────────────────────────┐
│ Stat Sheet  Saved    (⋯) │  one file fills the screen, no tab bar
│                          │
│   Stat sheet / initiative│
│                          │
│                          │
│     (📖)  ( ⬢ )  (📂)     │  floating buttons
└──────────────────────────┘
```

- **No toolbar and no sidebar column.** `App.tsx` sets `data-layout="phone"` on `.app` and renders `PhoneBar` instead of the toolbar.
- **Floating buttons** hover at the bottom centre (`PhoneBar.tsx`), from left to right:
  - **Library** (`book` [[Icons|icon]]): opens the [[Library#Editing the libraries|library editor]].
  - **Roll** (`d20`): big, centred and coloured with the mana gradient; opens the [[Dice Roller]].
  - **Files** (`folder-open`, turns into `close` while open): opens the sidebar as a popup.
- Depending on the open tab, **tab buttons** join them on the sides, see [[#Tab buttons]].
- The content scrolls underneath the buttons; documents and the welcome screen get extra space at the bottom (`--phone-bar-space`) so the last line can be scrolled above them. The [[PWA and Release#Updates|update notice]] moves up above the buttons.
- **Edge to edge.** `.app` is exactly `100dvh` tall, and the file's surface reaches the screen edges (no canvas padding, border or rounded corners). The page itself is not locked against scrolling: `overflow: hidden` on `html`/`body` turned off the browser's pull-to-refresh, so it was removed again.
- **No `viewport-fit=cover`.** Some Android browsers report the status bar as `safe-area-inset-top` even below their own address bar, which left an empty strip at the top. Without `viewport-fit=cover` the browser keeps the page out of the notch and home-indicator areas itself and every `env(safe-area-inset-*)` is 0; the `env()` paddings stay in `phone.css` in case `cover` comes back for the installed app.
- The layout follows the window: rotating a tablet or resizing a desktop window switches between the two layouts (`usePhoneLayout()` keeps `useUi().phone` in sync with `matchMedia`).

## Tab buttons

When an extension shows a strip across the bottom (Bard's playback bar, see [[Extension UI]]), the floating buttons move up to sit above it.

Some views get extra floating buttons beside the three main ones (slightly smaller, 46 px; the gaps shrink to 12 px so five buttons fit a 360 px screen):

```text
Initiative:        (⏮)  (📖)  ( ⬢ )  (📂)  (⏭)
Stat sheet, party:       (📖)  ( ⬢ )  (📂)  (🔥)
```

- **Initiative**: **Previous turn** (`skip-back`) on the far left and **Next turn** (`skip-forward`) on the far right. They are disabled exactly when the view's own *Previous* / *Next turn* buttons are (e.g. *Previous* in the first turn of round 1). On phones the view's own Previous / Next turn buttons in the encounter bar are hidden, so these are the only ones (they still press the hidden buttons, so the result is the same).
- **Stat sheet and party** (writable campaigns): the *Short rest* / *Long rest* buttons in the header are hidden on the phone and replaced by one **campfire** button on the far right. It opens a **drop-up** (the shared menu with `openMenu(…, { above: true })`, see [[Window Layout#Menus and dialogs]]) with *Short rest* and *Long rest*.
- With only a right-hand button, an invisible spacer on the left keeps the Roll button centred.
- While the files popup is open the tab buttons are hidden.

How it works: the bottom buttons don't know the views. They look for the same `data-shortcut` buttons the [[Documents#Keyboard shortcuts|single-key shortcuts]] press (`next-turn`, `previous-turn`, `short-rest`, `long-rest`) in the active tile, and a tap clicks that button (`runViewShortcut()`), so it does exactly what the view's button does, undo step included. `useViewShortcutState()` keeps the list up to date with a `MutationObserver` (views appear, re-render, enable and disable their buttons) and dockview's active panel / group events. The hidden rest buttons stay in the DOM for this.

## Text size

Text is larger on phones: below 700 px the root font size is 18 px instead of 16 px (`phone.css`, same breakpoint as `PHONE_QUERY`). Because the stylesheets size text in `rem`, every label, value and heading grows by the same factor; spacing in `px` stays as it is.

## Files popup

The [[Window Layout#Sidebar|sidebar]] (`Sidebar` with `popup`) **fills the whole screen** (the floating buttons stay on top) down to the strip of an extension, if there is one, so a playback bar stays visible and usable (the popup and its backdrop end at `--extension-shell-height`, see [[Extension UI]]), with bigger text and 44 px touch targets: file tree rows are 1.2 rem with larger chevrons, header buttons are 44 px. It holds everything the sidebar holds (campaign menu, new folder / file, file tree, campaign picker). Above the files (under the header and notices) sits a row with the [[Extension UI|extensions']] **toolbar buttons** (`PhoneToolbarWidget`), because the phone has no toolbar; the row is left out without extension buttons, and pressing a button closes the popup. The other toolbar buttons already have a place on the phone: Roll and Library are floating buttons, new files are made from the *New file* menu, Settings and Install app are in the header. The header also has a **Settings** icon button (gear, no text; opens [[Settings]]) and *Install app* as an icon while the browser offers it. On the phone, Settings lives only here.

It closes when a file is opened, with the Files button, a tap on the backdrop, or Escape (unless a menu or dialog is open on top). It is not a modal `<dialog>`, so the shared [[Window Layout#Menus and dialogs|context menus]] still work inside it. `filesOpen` is not saved; the popup always starts closed.

## One tab

The [[Canvas and Tiles|canvas]] still uses dockview, but shows a single tab:

- `openFile()` closes every other tab after opening a file (`keepActiveTab()`) and ignores split directions. Tab drag & drop is off (`disableDnd`).
- **No tab bar.** dockview's header (`.dv-tabs-and-actions-container`) is hidden. The [[Canvas and Tiles#Tile menu|tile menu]] instead **floats** as a round ⋯ button in the top-right corner (`PhoneTileMenu.tsx`, styled like the bottom buttons), and the document header leaves room for it. *Close* in that menu closes the file.
- The tile menu has no *Split right/down*, *Close other tabs* or *Close tile*; instead it has *Close*.
- Instead of the **Edit/View toggle**, stat sheets, initiatives and parties get **Edit** at the top of that ⋯ menu, so the top of the screen stays free. In edit mode the ⋯ button is replaced by a mana-coloured **tick** (*Done editing*) that switches back to view mode; undo, redo and the other menu entries are back once in view mode.
- The phone **never saves the dockview layout**, so the desktop layout of the campaign (`.dungeon-manager/workspace.json`, see [[Campaign Vault]]) stays as it was. Instead it remembers the one open file per campaign in `localStorage` (`dm-phone-file:<kind>:<campaign name>`) and reopens it. An open [[Extension UI|extension view]] (Bard) is remembered too (`dm-phone-view`, takes precedence until a file is opened) and added before its extension has registered: its tab says "not available" until then. Without a remembered file it opens the active tab of the saved desktop layout.
- Switching layouts keeps the file on screen, see [[#Switching layouts]].

## Switching layouts

When the window crosses the phone width (rotating a tablet, resizing a window), `switchLayout()` in `workspaceStore.ts` keeps what is on screen:

- **Desktop → phone**: the desktop layout is stored first (even changes from the last moment), then the focused tab (the active tab of the focused tile) becomes the phone's one tab and all others close. It is also remembered as the phone's file.
- **Phone → desktop**: the stored desktop layout (all tiles and tabs) is restored. The file the phone showed is focused, or added as a new tab if it is not part of the stored layout. Without a stored layout the file opens alone.

## Stat sheets

Sheets with a portrait open with a full-width portrait banner, see [[Stat Sheet View#Portrait banner]].

## Not done yet

Touch input (long-press for context menus, *Move to…* instead of drag & drop, bigger targets under `pointer: coarse`) and full-screen dialogs are still open; see [[Mobile Rollout#Touch]] and the `Mobile:` items in `todo.md`.

## Related
- [[Window Layout]]
- [[Mobile Rollout]]
- [[Canvas and Tiles]]
- [[Settings]]

## Back button

The **Back button of Android** (and the back gesture) works step by step instead of leaving the app: it closes an open context menu, then the topmost popup or dialog, then the files popup, then goes back in the tab history (the arrows of [[Canvas and Tiles#Tab history]], which the phone layout hides). Only when there is nothing left it leaves the app as usual. The browser history gets one extra entry for this (pushed again after each press), see `useBackButton.ts` (`handleBack()`).
