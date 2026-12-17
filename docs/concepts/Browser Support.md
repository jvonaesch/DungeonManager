---
tags: [concept]
---
# Browser Support

Back to [[index]] · Code: `src/features/campaign/browserSupport.ts`, `browserCopies.ts`, `zip.ts`, `CampaignPicker.tsx`

Dungeon Manager keeps each campaign as a folder of JSON files on the user's device (see [[Campaign Vault]]). Reading and **writing** that folder in place needs the browser's [File System Access API](https://developer.mozilla.org/en-US/docs/Web/API/Window/showDirectoryPicker) (`showDirectoryPicker()`), which not every browser offers. This page explains why, and what the app does instead.

## Who can edit folders, and why not the others

| Browser | Edit a folder in place | Why | What the app does |
| --- | --- | --- | --- |
| Chrome, Edge, Opera, Vivaldi (desktop) | yes | Chromium ships the File System Access API. | Opens the folder read/write. |
| Chrome on Android 132+ | yes (not verified on a device yet) | Chrome added the folder picker on Android in January 2025, see [[Mobile Rollout#Android Chrome: real folders]]. | Opens the folder read/write. |
| [[Desktop App]] (Windows, Linux, macOS) | yes | Bundles Chromium. | Opens the folder read/write. |
| Brave | only with a flag | Brave turns the API off for privacy. It can be switched on at `brave://flags/#file-system-access-api`. | Says how to turn it on; meanwhile a [[#Browser copies|browser copy]]. |
| Firefox | no | Mozilla has declined to implement the API: letting websites write to local folders is a security and privacy risk in its view. | [[#Browser copies|Browser copy]]. |
| Safari (macOS) | no | Apple only implements the *private* part (the origin private file system, OPFS), not access to folders the user picks. | Browser copy (Safari 26 and later), else a read-only snapshot. |
| Every browser on iPhone and iPad | no | All iOS browsers must use Safari's engine, so Chrome or Firefox there have the same limits as Safari. | As Safari. |
| Firefox and older browsers on Android | no | No folder picker. | Browser copy. |
| The [[Android App]] (APK) | yes | Android's own folder picker (Storage Access Framework) through a native plugin. | Opens the folder read/write. |
| Any page served over plain `http` (not localhost) | no | Browsers only offer file APIs in a secure context. | Says so; read-only snapshot. |

`folderLimitReason()` turns this into the sentence shown to the user (in the campaign picker, the sidebar notice and the error box), instead of a generic "use Chrome or Edge". `folderSupport()` decides how a picked folder opens: `folder`, `browser-copy` or `snapshot`. Both take a `BrowserEnv` (user agent, secure context, feature checks), so they are unit-tested without a real browser.

## Browser copies

Most browsers that cannot write to folders can still write to the **origin private file system (OPFS)**, a private storage area per website. When the folder picker is missing but OPFS files are writable (`createWritable()`), *Open campaign folder*:

1. lets the user pick the folder with `<input webkitdirectory>` (via `browser-fs-access`), which every browser supports for reading;
2. copies its JSON files and images into OPFS under `Campaigns/<folder name>` (a number is added when that name is taken);
3. opens the copy as a normal, fully editable campaign (`kind: 'browser'`, a `HandleFs` on the OPFS folder). Its tile layout is saved inside the copy, like for real folders.

The campaign picker lists the copies under **In this browser**, with a delete button (asks first). The sidebar notes that the campaign is stored in this browser only. The app asks the browser to keep this storage (`navigator.storage.persist()`), but clearing the browser's site data still deletes the copies, so they are a working copy, not a backup.

Browsers without writable OPFS (older Safari, plain `http`) still open a **read-only snapshot** (`MemoryFs`), as before.

## New campaigns in the browser

*Create a campaign* in the campaign picker (secondary to *Open campaign folder*, shown wherever OPFS is writable) starts a new campaign without picking a folder. It asks for a name inline (checked with `validateName()`, default "New Campaign"), creates `Campaigns/<name>` in OPFS with the starter folders `characters/`, `creatures/` and `encounters/` (`createBrowserCampaign()` in `browserCopies.ts`), and opens it as a browser campaign (`kind: 'browser'`). From then on it behaves exactly like a [[#Browser copies|browser copy]]: listed under **In this browser**, reopened on start, deletable from the picker. This works in every browser, including Chrome and Edge, for trying things out or working on a device without a suitable folder.

## Save as

Where the browser has the folder picker (see the table above), the campaign menu of a browser campaign or the example campaign offers *Save as…*:

1. Pending edits are saved first (`flushAll()`), so the copy is complete.
2. The folder picker asks where to save (read/write). If the picked folder is **empty**, the campaign is written into it; otherwise a sub-folder named after the campaign is created (with a number if that name is taken; `saveFolderName()`).
3. Every file and folder is copied, the hidden `.dungeon-manager/` files (tile layout, common rolls, libraries) included (`copyCampaign()`), so tabs come back as they were.
4. The new folder is added to **Recent** and opened instead of the browser campaign (`kind: 'folder'`).
5. For a browser campaign the app then offers to delete the copy left in this browser (*Delete browser copy* / *Keep it*). The example campaign stays as it is.

In browsers without the folder picker the menu has no *Save as…*, and the sidebar notice points to *Export as .zip* instead.

## Export as .zip

*Export as .zip* in the campaign menu (all campaigns, not only browser copies) downloads the whole campaign folder as `<name>.zip`, the hidden `.dungeon-manager/` app files included. This is how changes made in a browser copy get back onto the device. Where the browser has a save dialog (`showSaveFilePicker`) it is used, otherwise a normal download.

`zip.ts` is a small ZIP writer without compression ("stored" entries, UTF-8 names, CRC-32), so no new dependency is needed; campaign files are small JSON files and already-compressed images.

## Import a .zip

*Import a .zip* on the start screen (next to *Create a campaign*, wherever the browser can store campaigns) turns an archive into a **new browser campaign**, the counterpart of [[#Export as .zip]]: the campaign is named after the folder every file is in (what the export writes) or else after the archive, gets a free name like any copy (`importCampaignZip()`, `zipCampaignFiles()` in `browserCopies.ts`), and opens. Unsafe paths (`..`, absolute) and the junk of other tools (`__MACOSX/`, `.DS_Store`) are skipped. `readZip()` in `zip.ts` reads stored and deflated entries (the deflate comes from the browser's `DecompressionStream`); encrypted and ZIP64 archives are refused with a message.

## Related
- [[Campaign Vault]]
- [[Documents]]
- [[Desktop App]]
- [[Android App]]: real folders on Android through the system folder picker
- [[PWA and Release]]
- [[Mobile Rollout]]: browser copies and the .zip export are the start of its "campaign storage on mobile" step
