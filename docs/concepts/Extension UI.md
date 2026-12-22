---
tags: [concept]
status: experimental
---
# Extension UI

Back to [[index]] · Code: `src/features/extensions/` (`extensionUi.ts`, `ExtensionSlots.tsx`, `ExtensionViewPanel.tsx`), fields on `Extension` in `src/systems/types.ts`

An [[External Extensions|extension]] can add UI to the app through optional fields of `Extension`, read from the registry (the UI updates when an extension is imported, switched off or removed):

| Field | What it does |
| --- | --- |
| `icons` | The extension's own icons, by name: the children of a 24×24 `<svg>` drawn like the built-in set. Registered as `<extension id>.<name>` with the extension and removed with it; every place that takes an icon name takes them: `Icon`, menu entries (`openMenu`), palette commands, toolbar items. See [[Icons#Extension icons]]. |
| `toolbarItems` | Buttons at the end of the [[Window Layout#Toolbar|toolbar]] (above Settings; on the [[Phone Layout|phone]], which has no toolbar, as a row above the files in the files popup). An item has an `id`, `label`, `icon` (an icon name, built-in or `<extension id>.<name>`, or any React node) and either `view` (opens that view as a tab; **Ctrl+Shift** opens one more tab of it to the right of the active tile, so two can be side by side) or `onClick`. |
| `views` | Components that open as a **tab without a file** (`extensionView` panel in the canvas). `openExtensionView(extensionId, viewId, { newWindow })` opens one in the active tile or brings its open tab to the front; with `newWindow` it always adds another tab (in a tile to the right). The extension's own state is shared by its tabs; an extension that wants separate navigation per tab keeps it itself. On the [[Phone Layout|phone]] there is one tab: the view replaces what is on screen and is remembered (`phoneView.ts`, `localStorage` `dm-phone-view`), so the next start opens it again; opening a file forgets it. A saved layout that holds the tab while the extension is off shows "This extension is not available." |
| `shell` | Components rendered once below the whole window (`placement: 'bottom'`, a full-width strip under toolbar, sidebar and tiles), whichever tab is open. The slot renders nothing when it has nothing to show. On the phone layout the floating buttons ([[Phone Layout]]) sit above the strip: `ExtensionShell` publishes its height as `--extension-shell-height` on the root element (removed with the strip), `phone.css` adds it to the buttons' `bottom`. The strip adds no bottom padding of its own: without `viewport-fit=cover` the browser already keeps the page out of the gesture area (see [[Phone Layout]]), and an Android browser or WebView that reports `env(safe-area-inset-bottom)` anyway left an empty band under the bar. |
| `commands` | [[Command Palette]] commands. Ids must start with `<extension id>.`; they are registered with the extension and removed with it. An optional `icon` (an icon name) is shown before the title. |

`openExtensionView` and the types `ToolbarItem`, `ExtensionView`, `ShellSlot` are part of the host API ([[External Extensions#Host API]]); adding them does not change `HOST_API_VERSION`.

Not built yet: shell placements other than the bottom, settings pages for extensions, a view that opens by default.
