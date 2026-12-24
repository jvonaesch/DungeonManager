import type { AnyIconName } from '../icons/extensionIcons';
import type { ComponentType, ReactNode } from 'react';
import type { Command } from '../features/commands/registry';
import type { DiceGroup, DiceResult, DiceRoll } from '../features/dice/dice';
import type { EquipmentItem, Feature, StatSheet } from '../types/statSheet';

/**
 * Game systems and extensions: what a campaign's rules are made of. The core knows no game; D&D 5e, the Generic system and
 * imported extensions such as Draw Steel are contributed through the same types. See docs/concepts/Game Systems.md
 */

/** Rests a system can offer; each system picks its own and names them (Draw Steel's respite is a `long` rest). */
export type RestKind = 'short' | 'long';

/** An entry of the dice popup's *Common rolls*; `x` in the notation is the modifier of the roll before. */
export interface SystemCommonRoll {
  label: string;
  notation: string;
  keepName?: boolean;
}

/** One attribute of a system: an ability score in D&D, a characteristic in Draw Steel. */
export interface AttributeDef {
  id: string;
  name: string;
  /** Short label on the sheet, e.g. `STR`, `MGT`. */
  abbr: string;
  min: number;
  max: number;
  /** Value on a new sheet. */
  initial: number;
}

/** A skill (or other proficiency) of a system, optionally bound to an attribute and grouped. */
export interface SkillDef {
  id: string;
  name: string;
  /** Attribute whose bonus a check of the skill adds; absent when the player picks one per test (Draw Steel). */
  attribute?: string;
  /** Heading the skill is listed under, e.g. Draw Steel's skill groups. */
  group?: string;
}

/**
 * Where the stat sheet's sections go. A section id is a core section (`attributes`, `hitPoints`, `attacks`, …, see
 * `coreSections.tsx`) or one an extension registers (`dnd5e.skills`, `drawsteel.abilities`). Unknown ids are skipped,
 * so a layout naming a section of a missing extension still renders the rest.
 */
export interface SheetLayout {
  /** Under the name: who the sheet is (class, level, challenge rating…). */
  identity: string[];
  /** In the header next to the portrait, e.g. the attributes. */
  header: string[];
  /** The strip of combat values. */
  vitals: string[];
  /** The row of conditions under the vitals. */
  status: string[];
  /** The cards of the sheet's body, column by column. */
  columns: string[][];
}

/** What every section of a stat sheet receives. */
export interface SheetContext {
  path: string;
  sheet: StatSheet;
  system: GameSystem;
  /** Edit mode in a writable campaign. */
  edit: boolean;
  /** The campaign can be written: live play values (HP, conditions…) stay editable in view mode. */
  live: boolean;
  /** The sheet's name for captions, `Unnamed` when it has none. */
  who: string;
  character: boolean;
  /** Proficiency rows without a mark are listed (setting, sheet override or edit mode). */
  showUnset: boolean;
  set: (patch: Partial<StatSheet>) => void;
  onChange: (next: StatSheet) => void;
}

/** A known section of the stat sheet. */
export interface SheetSection {
  Component: ComponentType<SheetContext>;
  /** Whether the section shows for this sheet; absent: always. */
  visible?: (ctx: SheetContext) => boolean;
}

/** Words that differ between systems; the sheet, initiative and party views use them for labels. */
export interface SystemTerms {
  /** `Ability scores`, `Characteristics`. */
  attributes: string;
  /** `Hit Points`, `Stamina`. */
  hitPoints: string;
  /** `HP`, `Stamina`. */
  hitPointsShort: string;
  /** What a roll of an attribute is called: `check` (D&D) or `test` (Draw Steel). */
  check: string;
  /** Unit after the speed, e.g. ` ft`; empty for squares. */
  speedUnit: string;
  features: string;
  proficiencies: string;
}

/** Game mechanics a system has; the views leave out what is false. */
export interface SystemMechanics {
  /** Armor Class on sheets, initiative and party cards. */
  armorClass: boolean;
  /** Initiative is rolled per participant (the d20 button and *Roll initiative*); off: the order is set by hand. */
  initiativeRoll: boolean;
  /** Concentration on spells and its saves after damage. */
  concentration: boolean;
  /** Death saves of dying characters. */
  deathSaves: boolean;
  /** Hit dice spent on a short rest. */
  hitDice: boolean;
  /** Coins in the equipment card. */
  currency: boolean;
  /** The spells library (and its tab in the library dialog); absent means true. */
  spells?: boolean;
}

export interface GameSystem {
  id: string;
  name: string;
  /** One line for the settings. */
  description: string;
  /** Id of the extension that provides the system. */
  extension: string;
  /** Offered only while experimental features are on (a campaign that already uses it keeps it). */
  experimental?: boolean;
  terms: SystemTerms;
  mechanics: SystemMechanics;
  attributes: AttributeDef[];
  /** Whether an attribute shows a score and a derived bonus (D&D) or only its value, which is the bonus (Draw Steel). */
  attributeScores: boolean;
  attributeValue: (sheet: StatSheet, id: string) => number;
  withAttribute: (sheet: StatSheet, id: string, value: number) => Partial<StatSheet>;
  /** What a check of the attribute adds to the roll. */
  attributeBonus: (sheet: StatSheet, id: string) => number;
  /** The dice of a check or test with a bonus: `1d20 + bonus`, `2d10 + bonus`. */
  checkDice: (bonus: number) => DiceRoll;
  /** The dice the popup starts with when nothing was rolled yet. */
  defaultDice: DiceRoll;
  /** The dice group the plus button of the dice popup adds (Draw Steel: 2d10); a single d20 when absent. */
  addDice?: DiceGroup;
  /** Default entries of the dice popup's *Common rolls* (a campaign can change them). */
  commonRolls: readonly SystemCommonRoll[];
  /** What a roll means beyond its total, shown under it (Draw Steel's power roll tiers); null for nothing. */
  rollOutcome?: (result: DiceResult) => string | null;
  rests: {
    kinds: RestKind[];
    labels: Record<RestKind, string>;
    hints: Record<RestKind, string>;
    /** Runs after the core rest (resources, spell slots, hit points); adds what the system restores. */
    after?: (sheet: StatSheet, kind: RestKind) => { sheet: StatSheet; restored: string[] };
  };
  /** A short state next to the hit points, e.g. Draw Steel's `Winded` and `Dying`. */
  hitPointsState?: (sheet: StatSheet) => string | null;
  /** Suggested status effects (conditions) of the system. */
  conditions: string[];
  layout: SheetLayout;
  /** A new, empty stat sheet. */
  newSheet: (name: string) => StatSheet;
}

/**
 * A bundle of systems and sheet sections. The built-in ones (core, D&D 5e) are compiled into the app and registered at
 * start-up through `registerExtension`; external ones (Draw Steel) are imported as `.dmext` files and registered the
 * same way. See docs/concepts/Game Systems.md and docs/concepts/External Extensions.md
 */
export interface Extension {
  id: string;
  name: string;
  description: string;
  experimental?: boolean;
  /** Licence or attribution text the content needs, shown in Settings. */
  attribution?: string;
  /** The core extension cannot be switched off. */
  core?: boolean;
  systems?: GameSystem[];
  sections?: Record<string, SheetSection>;
  /** Set by the loader on imported extensions (never by the extension itself). */
  external?: boolean;
  /** Version of an imported extension, from its package. */
  version?: string;
  /** Example campaigns the extension brings, offered next to the D&D one (set by the loader from the package). */
  examples?: ExtensionExample[];
  /** Where the extension's game gets creatures from, as the SRD does for D&D. See docs/concepts/Creature Sources.md */
  creatureSources?: CreatureSource[];
  /** Where the extension's game gets features and items from (a section of the library). See docs/concepts/Library Sources.md */
  librarySources?: LibrarySource[];
  /**
   * The extension's own icons, by name: the children of a 24×24 `<svg>` drawn in `currentColor` like the built-in set
   * (docs/ui/Icons.md). Used anywhere an icon name is taken as `<extension id>.<name>`.
   */
  icons?: Record<string, ReactNode>;
  /** Buttons the extension adds to the toolbar. See docs/concepts/Extension UI.md */
  toolbarItems?: ToolbarItem[];
  /** Views the extension can open as a tab (without a file). */
  views?: ExtensionView[];
  /** Components shown once in the app shell, outside any tab (a playback bar). */
  shell?: ShellSlot[];
  /** Commands for the command palette (Ctrl+P). Their ids must start with `<extension id>.`. */
  commands?: Command[];
}

/** A toolbar button of an extension: it opens one of the extension's views, or runs `onClick`. */
export interface ToolbarItem {
  id: string;
  label: string;
  /** An icon name (built-in, or the extension's own as `<extension id>.<name>`), or any element to draw. */
  icon: AnyIconName | ReactNode;
  /** The id of one of the extension's `views`: the button opens it as a tab. */
  view?: string;
  onClick?: () => void;
}

export interface ExtensionView {
  id: string;
  title: string;
  component: ComponentType;
}

export interface ShellSlot {
  id: string;
  /** Only the bottom of the window for now: a full-width strip below the toolbar, sidebar and tabs. */
  placement: 'bottom';
  component: ComponentType;
}

/** What a library source offers: feature cards, items (equipment, treasures) or the abilities of a game system (a library tab of their own, dragged onto the abilities section). */
export type LibrarySourceKind = 'features' | 'items' | 'abilities';

/**
 * An ability of a game system (Draw Steel): the object its abilities section stores, with a `name`, and a
 * `description` that is only shown as the preview. It has no library of its own: the entries of a source are dragged
 * onto the section (`ABILITY_DRAG_TYPE`).
 */
export interface LibraryAbility {
  name: string;
  description?: string;
  [field: string]: unknown;
}

/** An entry a library source lists: loaded when it is shown. */
export interface LibraryHit {
  /** Unique inside the source and kind; handed back to `load`. */
  key: string;
  name: string;
  /** A short line next to the name, e.g. the class or echelon. */
  summary?: string;
}

/**
 * An online collection of features and items an extension adds to the library, as a section next to the global and
 * campaign libraries (Draw Steel's Steel Compendium). Its entries are searched with the library's search field, can
 * be picked like library entries and dragged like SRD results.
 */
export interface LibrarySource {
  id: string;
  /** Title of the section, e.g. `Steel Compendium`. */
  name: string;
  /** Licence or credit text shown under the results. */
  attribution?: string;
  homepage?: string;
  kinds: LibrarySourceKind[];
  /** Lists the entries of a kind whose name matches the query (every word). */
  search: (kind: LibrarySourceKind, query: string, signal?: AbortSignal) => Promise<LibraryHit[]>;
  /** Builds the entry of a hit of `search`. */
  load: (
    kind: LibrarySourceKind,
    hit: LibraryHit,
    signal?: AbortSignal,
  ) => Promise<Feature | EquipmentItem | LibraryAbility>;
}

/** One setting of a creature source (the parsing options of the source dialog). */
export interface SourceOptionDef {
  id: string;
  label: string;
  hint?: string;
  type: 'text' | 'boolean' | 'select';
  /** The choices of a `select`. */
  choices?: { value: string; label: string }[];
  default: string | boolean;
}

/** The values of a source's options by option id (defaults filled in by the app). */
export type SourceOptions = Record<string, string | boolean>;

/** A creature a source offers: listed by name, loaded into a stat sheet when chosen. */
export interface CreatureHit {
  /** Unique inside the source; handed back to `load`. */
  key: string;
  name: string;
  /** A short line under the name, e.g. the family or level. */
  summary?: string;
}

/**
 * A place an extension's creatures come from: an online collection it searches and loads from, and/or files the
 * user downloaded and imports (`parseFile`). The app stores the imports and the option values, shows the search
 * dialog and creates the stat sheets or initiative entries. See docs/concepts/Creature Sources.md
 */
export interface CreatureSource {
  id: string;
  name: string;
  description: string;
  /** Licence or credit text shown in the dialog. */
  attribution?: string;
  /** Link to where the content lives, shown in the dialog. */
  homepage?: string;
  options?: SourceOptionDef[];
  /** Searches the online collection by name; absent: the source only has imported files. */
  search?: (query: string, options: SourceOptions, signal?: AbortSignal) => Promise<CreatureHit[]>;
  /** Builds the stat sheet of a hit of `search`. */
  load?: (hit: CreatureHit, options: SourceOptions, signal?: AbortSignal) => Promise<StatSheet>;
  /** Reads a downloaded file into stat sheets (throws a readable error for a file it cannot read). */
  parseFile?: (name: string, text: string, options: SourceOptions) => StatSheet[];
  /** What `parseFile` takes, for the file picker (e.g. `.json`). */
  fileAccept?: string;
  /**
   * The standard data, downloaded in one go and kept on the device (e.g. the whole bestiary). With it the app asks on
   * first use whether to download it or to import files by hand, and searches only what is stored.
   */
  download?: SourceDownload;
}

/** How a source downloads its standard data (see `CreatureSource.download`). */
export interface SourceDownload {
  /** Where the data comes from, shown before downloading, e.g. `github.com/SteelCompendium/data-bestiary-json`. */
  from: string;
  /** A link to it. */
  url?: string;
  /** What to expect, e.g. `About 400 stat blocks, a few MB.` */
  note?: string;
  /** Downloads and reads everything; reports progress as files done of total. Throws a readable error. */
  run: (
    options: SourceOptions,
    onProgress: (done: number, total: number) => void,
    signal?: AbortSignal,
  ) => Promise<StatSheet[]>;
}

/** An example campaign of an extension: its files by path, copied into its own browser folder when opened. */
export interface ExtensionExample {
  /** Unique id, remembered for reopening (`drawsteel`). */
  id: string;
  /** Button text, e.g. `Draw Steel example campaign`. */
  label: string;
  /** Name of its folder in the browser's private storage. */
  folder: string;
  files: Record<string, string>;
}
