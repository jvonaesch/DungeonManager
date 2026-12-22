/**
 * What an imported extension may use of the app. An extension is built as its own bundle that leaves the modules
 * below out (`react`, `react/jsx-runtime` and `@dungeon-manager/host`) and finds them on `globalThis.DungeonManagerHost`
 * when it runs, so it shares the app's React and building blocks. This file is the one entry point of that API: the
 * extension repository type-checks and tests against it, and changing or removing an export is a breaking change
 * (raise `HOST_API_VERSION` in `package.ts`). See docs/concepts/External Extensions.md#Host API
 */
import * as react from 'react';
import * as jsxRuntime from 'react/jsx-runtime';

export { react, jsxRuntime };

// Dice and notation.
export { dice, roll } from '../../features/dice/dice';
export type { DiceResult, DiceRoll } from '../../features/dice/dice';
export { formatModifier } from '../../features/dice/notation';

// Stat sheet building blocks.
export { KindSelect } from '../../features/stat-sheet/coreSections';
export { AddButton, NumberField, RemoveButton, Rollable, TextField } from '../../features/stat-sheet/fields';
export { Card, ProficiencyMark, Stat } from '../../features/stat-sheet/sheetParts';
export { restSheet } from '../../features/stat-sheet/rest';
export { MarkdownField } from '../../features/text/MarkdownField';
export { InlineMarkdown } from '../../features/text/TextView';
export { Icon } from '../../icons/Icon';
export type { AnyIconName, ExtensionIconName } from '../../icons/extensionIcons';
export type { IconName } from '../../icons/icons';

export { ABILITY_DRAG_TYPE, readAbilityDrag } from '../../features/library/abilityDrag';

// Commands of the command palette (Ctrl+P).
export { registerCommand, unregisterCommand } from '../../features/commands/registry';
export type { Command } from '../../features/commands/registry';

// Data files, for the extension's tests and its own tools.
export { parseDataFile, serializeDataFile } from '../../types/dataFile';
export type { StatSheet } from '../../types/statSheet';

// The types an extension is written against.
export type {
  AttributeDef,
  CreatureHit,
  CreatureSource,
  Extension,
  ExtensionExample,
  GameSystem,
  LibraryAbility,
  LibraryHit,
  LibrarySource,
  LibrarySourceKind,
  RestKind,
  SheetContext,
  SheetLayout,
  SheetSection,
  SkillDef,
  SourceDownload,
  SourceOptionDef,
  SourceOptions,
  SystemCommonRoll,
} from '../../systems/types';

// The app's popup menu (the one of the right-click menus), for an extension's own context menus.
export { openMenu } from '../../app/menu/menuStore';
export type { MenuEntry, MenuItem, MenuSubmenu } from '../../app/menu/menuStore';

// Extension UI: open one of an extension's views as a tab.
export { openExtensionView } from '../../features/extensions/extensionUi';
export type { ExtensionView, ShellSlot, ToolbarItem } from '../../systems/types';

// Browser capabilities: login to an online service in the system browser (desktop and Android apps), and where the app runs.
export { beginOAuth, hostPlatform, oauthRedirectUri } from '../../features/oauth/oauth';
export type { HostPlatform, OAuthSession } from '../../features/oauth/oauth';
