import type { ReactNode } from 'react';

/**
 * Dungeon Manager icon set. Original drawings on a 24×24 grid:
 * flat, single colour (`currentColor`), bold 2.25px strokes, round caps and joins.
 * See docs/ui/Icons.md for the drawing rules and how to add an icon.
 */
export const icons = {
  'sidebar-collapse': (
    <>
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <path d="M9 4v16" />
      <path d="M15.5 9.5 13 12l2.5 2.5" />
    </>
  ),
  'sidebar-expand': (
    <>
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <path d="M9 4v16" />
      <path d="M13 9.5 15.5 12 13 14.5" />
    </>
  ),
  // The right sidebar's pair: the divider on the right, the arrow pointing the way the bar moves.
  'rightbar-collapse': (
    <>
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <path d="M15 4v16" />
      <path d="M8.5 9.5 11 12l-2.5 2.5" />
    </>
  ),
  'rightbar-expand': (
    <>
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <path d="M15 4v16" />
      <path d="M11 9.5 8.5 12 11 14.5" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="2.75" />
      <circle cx="12" cy="12" r="6.25" />
      <path d="M18.5 12h2M16.6 16.6l1.4 1.4M12 18.5v2M7.4 16.6 6 18M5.5 12h-2M7.4 7.4 6 6M12 5.5v-2M16.6 7.4 18 6" />
    </>
  ),
  'folder-plus': (
    <>
      <path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H9l2 2.5h7.5A2.5 2.5 0 0 1 21 10v7.5a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5Z" />
      <path d="M12 11v5.5M9.25 13.75h5.5" />
    </>
  ),
  'file-plus': (
    <>
      <path d="M13.5 3H7.5A2.5 2.5 0 0 0 5 5.5v13A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V8.5Z" />
      <path d="M13.5 3v5.5H19" />
      <path d="M12 11.5V17M9.25 14.25h5.5" />
    </>
  ),
  'chevron-right': <path d="m9.5 6 6 6-6 6" />,
  'chevron-down': <path d="m6 9.5 6 6 6-6" />,
  'chevron-up': <path d="m6 14.5 6-6 6 6" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M19.5 12h2M17.3 17.3l1.4 1.4M12 19.5v2M6.7 17.3l-1.4 1.4M4.5 12h-2M6.7 6.7 5.3 5.3M12 4.5v-2M17.3 6.7l1.4-1.4" />
    </>
  ),
  moon: <path d="M20 14.5A8.25 8.25 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z" />,
  monitor: (
    <>
      <rect x="3" y="4" width="18" height="12.5" rx="2.5" />
      <path d="M12 16.5V20M8 20h8" />
    </>
  ),
  close: <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />,
  'close-others': (
    <>
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <path d="M9 9.5l6 6M15 9.5l-6 6" />
    </>
  ),
  scissors: (
    <>
      <circle cx="6.5" cy="6.5" r="2.5" />
      <circle cx="6.5" cy="17.5" r="2.5" />
      <path d="M8.5 8 20 18.5M8.5 16 20 5.5" />
    </>
  ),
  copy: (
    <>
      <rect x="9" y="9" width="11" height="11" rx="2.5" />
      <path d="M15 9V6.5A2.5 2.5 0 0 0 12.5 4h-6A2.5 2.5 0 0 0 4 6.5v6A2.5 2.5 0 0 0 6.5 15H9" />
    </>
  ),
  paste: (
    <>
      <rect x="5" y="5" width="14" height="16" rx="2.5" />
      <path d="M9 5V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V5" />
      <path d="M9 12h6M9 16h4" />
    </>
  ),
  plus: <path d="M12 5.5v13M5.5 12h13" />,
  minus: <path d="M5.5 12h13" />,
  'arrow-left': <path d="M19 12H5.5m6-6.5L5.5 12l6 6.5" />,
  'arrow-right': <path d="M5 12h13.5m-6-6.5 6 6.5-6 6.5" />,
  'chevron-left': <path d="M14.5 6.5 9 12l5.5 5.5" />,
  link: (
    <>
      <path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1.25 1.25" />
      <path d="M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1.25-1.25" />
    </>
  ),
  quill: (
    <>
      <path d="M19.5 4.5c-7 0-12 5-12.5 12L4.5 20" />
      <path d="M19.5 4.5c0 7-5 12-12 12.5" />
      <path d="M14.5 9.5 10 14" />
    </>
  ),
  bolt: <path d="M13.5 3 5.5 13.5h6l-1 7.5 8-10.5h-6Z" />,
  shield: <path d="M12 3.25 19.5 6v5.5c0 4.6-3.2 7.8-7.5 9.25-4.3-1.45-7.5-4.65-7.5-9.25V6Z" />,
  sword: (
    <>
      <path d="M16.5 4H20v3.5l-10 10L6.5 14Z" />
      <path d="M5 12.5l6.5 6.5M7.5 16.5 4 20" />
    </>
  ),
  heal: <path d="M9.5 4h5v5.5H20v5h-5.5V20h-5v-5.5H4v-5h5.5Z" />,
  heart: (
    <path d="M12 19.5s-7.5-4.4-7.5-9.75A4.25 4.25 0 0 1 12 7a4.25 4.25 0 0 1 7.5 2.75c0 5.35-7.5 9.75-7.5 9.75Z" />
  ),
  sort: (
    <>
      <path d="M7.5 4.5v15M4.5 16.5l3 3 3-3" />
      <path d="M13.5 6.5h6M13.5 12h4.5M13.5 17.5h3" />
    </>
  ),
  'skip-forward': (
    <>
      <path d="M5.5 6 13 12l-7.5 6Z" />
      <path d="M18.5 6v12" />
    </>
  ),
  'skip-back': (
    <>
      <path d="M18.5 6 11 12l7.5 6Z" />
      <path d="M5.5 6v12" />
    </>
  ),
  pack: (
    <>
      <path d="M4 8.5h16v9a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5Z" />
      <path d="M4 8.5 5.5 4h13L20 8.5" />
      <path d="M10 12.5h4" />
    </>
  ),
  unpack: (
    <>
      <path d="M4 10.5h16v7a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5Z" />
      <path d="M4 10.5 2.75 7M20 10.5 21.25 7" />
      <path d="M12 3v5M9.75 5.25 12 3l2.25 2.25" />
    </>
  ),
  download: (
    <>
      <path d="M12 4v11M7.5 10.5 12 15l4.5-4.5" />
      <path d="M4.5 15.5v2a2.5 2.5 0 0 0 2.5 2.5h10a2.5 2.5 0 0 0 2.5-2.5v-2" />
    </>
  ),
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  d20: (
    <>
      <path d="M12 2.75 20 7.4v9.2l-8 4.65-8-4.65V7.4Z" />
      <path d="M12 7.5 16.5 15h-9Z" />
      <path d="M12 2.75V7.5M4 7.4l3.5 7.6M20 7.4 16.5 15M7.5 15 12 21.25 16.5 15" />
    </>
  ),
  more: (
    <>
      <path d="M6 12h.01M12 12h.01M18 12h.01" strokeWidth={3.25} />
    </>
  ),
  pencil: (
    <>
      <path d="M15.5 4.5a2.12 2.12 0 0 1 3 3L8 18l-4 1 1-4Z" />
      <path d="m13.5 6.5 3 3" />
    </>
  ),
  book: (
    <>
      <path d="M12 6.5C10.2 5.1 7.4 4.5 4 4.5v13c3.4 0 6.2.6 8 2 1.8-1.4 4.6-2 8-2v-13c-3.4 0-6.2.6-8 2Z" />
      <path d="M12 6.5v13" />
    </>
  ),
  concentration: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M15.25 9.25a4.5 4.5 0 1 0 0 5.5" />
    </>
  ),
  flask: (
    <>
      <path d="M9 3.5h6M10.25 3.5v5.75L4.9 18.6a1.4 1.4 0 0 0 1.2 2.15h11.8a1.4 1.4 0 0 0 1.2-2.15L13.75 9.25V3.5" />
      <path d="M7.6 14.75h8.8" />
    </>
  ),
  list: (
    <>
      <path d="M9.5 6.5h10M9.5 12h10M9.5 17.5h10" />
      <path d="M4.75 6.5h.01M4.75 12h.01M4.75 17.5h.01" strokeWidth={3.25} />
    </>
  ),
  cards: (
    <>
      <rect x="6.5" y="4" width="11" height="16" rx="2.5" />
      <path d="M3 8v8M21 8v8" />
      <path d="M9.75 10.5h4.5M9.75 14.5h4.5" />
    </>
  ),
  scroll: (
    <>
      <path d="M6 3.5h12a2 2 0 0 1 0 4H6a2 2 0 0 1 0-4ZM6 16.5h12a2 2 0 0 1 0 4H6a2 2 0 0 1 0-4Z" />
      <path d="M6.5 7.5v9M17.5 7.5v9M9.5 10.5h5M9.5 13.5h5" />
    </>
  ),
  bookmark: <path d="M7 3.75h10a1 1 0 0 1 1 1V20.5l-6-4-6 4V4.75a1 1 0 0 1 1-1Z" />,
  nametag: (
    <>
      <path d="M5.5 5h13A2.5 2.5 0 0 1 21 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5v-9A2.5 2.5 0 0 1 5.5 5Z" />
      <path d="M7 10h10M7 14h6" />
    </>
  ),
  coin: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M14.75 9.5c-.4-.9-1.4-1.5-2.75-1.5-1.5 0-2.75.8-2.75 2s1.1 1.6 2.75 2 2.75.8 2.75 2-1.25 2-2.75 2c-1.35 0-2.35-.6-2.75-1.5M12 6.5V8M12 16v1.5" />
    </>
  ),
  trash: (
    <>
      <path d="M4 6.5h16M9.5 6.5V4.5h5v2" />
      <path d="M6 6.5 7 19a1.5 1.5 0 0 0 1.5 1.5h7A1.5 1.5 0 0 0 17 19l1-12.5" />
    </>
  ),
  'split-right': (
    <>
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <path d="M12 4v16" />
    </>
  ),
  'split-down': (
    <>
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <path d="M3 12h18" />
    </>
  ),
  'folder-open': (
    <>
      <path d="M3 17.5V7.5A2.5 2.5 0 0 1 5.5 5H9l2 2.5h6A2.5 2.5 0 0 1 19.5 10v.5" />
      <path d="M3 17.5 5.6 11.8a1.5 1.5 0 0 1 1.4-.8h13a1 1 0 0 1 .9 1.4l-2.6 6.1a1.5 1.5 0 0 1-1.4.9H5a2 2 0 0 1-2-1.9Z" />
    </>
  ),
  refresh: (
    <>
      <path d="M19.5 12A7.5 7.5 0 1 1 17 6.4" />
      <path d="M19.5 4v4.5H15" />
    </>
  ),
  undo: (
    <>
      <path d="M8.5 5 4.5 9l4 4" />
      <path d="M4.5 9h10a5 5 0 0 1 0 10H9" />
    </>
  ),
  redo: (
    <>
      <path d="M15.5 5l4 4-4 4" />
      <path d="M19.5 9h-10a5 5 0 0 0 0 10H15" />
    </>
  ),
  pin: (
    <>
      <path d="M12 21s6.5-5.6 6.5-11a6.5 6.5 0 0 0-13 0c0 5.4 6.5 11 6.5 11Z" />
      <circle cx="12" cy="10" r="2.25" />
    </>
  ),
  village: (
    <>
      <path d="M3.5 11.5 12 4.5l8.5 7" />
      <path d="M6 10v10h12V10" />
      <path d="M10.25 20v-5h3.5v5" />
    </>
  ),
  town: (
    <>
      <path d="M2.5 12.5 7.5 8.5l5 4" />
      <path d="M4 11.5V20h7V11.5" />
      <rect x="13.5" y="5" width="7" height="15" rx="1" />
      <path d="M17 20v-3M13.5 9h7" />
    </>
  ),
  city: (
    <>
      <path d="M2.5 20h19" />
      <rect x="4" y="10" width="5" height="10" rx="1" />
      <rect x="9" y="4" width="6" height="16" rx="1" />
      <rect x="15" y="9" width="5" height="11" rx="1" />
      <path d="M12 8h.01M12 12h.01M12 16h.01M6.5 14h.01M17.5 13h.01" />
    </>
  ),
  npc: (
    <>
      <path d="M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-6l-4 4v-4H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z" />
      <circle cx="12" cy="8.75" r="2" />
      <path d="M8.5 14a3.5 3.5 0 0 1 7 0" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8.5" r="3.75" />
      <path d="M5 20a7 7 0 0 1 14 0" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8.5" r="3.25" />
      <path d="M3 19.5a6 6 0 0 1 12 0" />
      <path d="M15.5 5.6a3.25 3.25 0 0 1 0 5.8M17.5 14.2a6 6 0 0 1 3.5 5.3" />
    </>
  ),
  table: (
    <>
      <path d="M3 5h18M3 12h6M3 19h6" />
      <rect x="12.5" y="10.5" width="8.5" height="8.5" rx="2" />
      <path d="M15.25 13.25h.01M18.25 16.25h.01" />
    </>
  ),
  grid: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <path d="M3 10h18M3 15h18M9.5 4v16" />
    </>
  ),
  'row-add-before': (
    <>
      <path d="M12 3v5.5M9.25 5.75h5.5" />
      <rect x="3" y="11.5" width="18" height="3.5" rx="1.5" />
      <rect x="3" y="17.5" width="18" height="3.5" rx="1.5" />
    </>
  ),
  'row-add-after': (
    <>
      <rect x="3" y="3" width="18" height="3.5" rx="1.5" />
      <rect x="3" y="9" width="18" height="3.5" rx="1.5" />
      <path d="M12 15.5V21M9.25 18.25h5.5" />
    </>
  ),
  'column-add-before': (
    <>
      <path d="M3 12h5.5M5.75 9.25v5.5" />
      <rect x="11.5" y="3" width="3.5" height="18" rx="1.5" />
      <rect x="17.5" y="3" width="3.5" height="18" rx="1.5" />
    </>
  ),
  'column-add-after': (
    <>
      <rect x="3" y="3" width="3.5" height="18" rx="1.5" />
      <rect x="9" y="3" width="3.5" height="18" rx="1.5" />
      <path d="M15.5 12H21M18.25 9.25v5.5" />
    </>
  ),
  'row-remove': (
    <>
      <path d="m9.5 3.5 5 5M14.5 3.5l-5 5" />
      <rect x="3" y="11.5" width="18" height="3.5" rx="1.5" />
      <rect x="3" y="17.5" width="18" height="3.5" rx="1.5" />
    </>
  ),
  'column-remove': (
    <>
      <path d="m3.5 9.5 5 5M8.5 9.5l-5 5" />
      <rect x="11.5" y="3" width="3.5" height="18" rx="1.5" />
      <rect x="17.5" y="3" width="3.5" height="18" rx="1.5" />
    </>
  ),
  'align-default': <path d="M4 6h16M4 10h16M4 14h16M4 18h16" />,
  'align-left': <path d="M4 6h16M4 10h10M4 14h16M4 18h10" />,
  'align-center': <path d="M4 6h16M7 10h10M4 14h16M7 18h10" />,
  'align-right': <path d="M4 6h16M10 10h10M4 14h16M10 18h10" />,
  hourglass: (
    <>
      <path d="M6.5 3.5h11M6.5 20.5h11" />
      <path d="M7.5 3.5c0 4.5 4.5 5.5 4.5 8.5s-4.5 4-4.5 8.5M16.5 3.5c0 4.5-4.5 5.5-4.5 8.5s4.5 4 4.5 8.5" />
    </>
  ),
  campfire: (
    <>
      <path d="M12 2.75c-2.75 3.1-4.75 5.2-4.75 7.85a4.75 4.75 0 0 0 9.5 0c0-2.65-2-4.75-4.75-7.85Z" />
      <path d="M12 15.6a1.9 1.9 0 0 1-1.9-1.9c0-1.1.75-1.95 1.9-3.3" />
      <path d="M4 17.75 20 21M4 21l16-3.25" />
    </>
  ),
  alert: (
    <>
      <path d="M12 4 21 19.5H3Z" />
      <path d="M12 10v4M12 16.75h.01" />
    </>
  ),
  axe: (
    <g transform="rotate(45 12 12)">
      <path d="M12 3v18.5" />
      <path d="M12 7.4A3.6 3.6 0 0 0 15.6 2.6A6.6 6.6 0 0 1 15.6 15.4A3.6 3.6 0 0 0 12 10.6Z" />
      <path d="M12 7.4A3.6 3.6 0 0 1 8.4 2.6A6.6 6.6 0 0 0 8.4 15.4A3.6 3.6 0 0 1 12 10.6Z" />
    </g>
  ),
  chest: (
    <>
      <path d="M4 11V8.5A4.5 4.5 0 0 1 8.5 4h7A4.5 4.5 0 0 1 20 8.5V11" />
      <path d="M4 11h16v7.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5Z" />
      <rect x="10" y="9.5" width="4" height="4" rx="1" />
      <path d="M7 11v9M17 11v9" />
    </>
  ),
  file: (
    <>
      <path d="M13.5 3H7.5A2.5 2.5 0 0 0 5 5.5v13A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V8.5Z" />
      <path d="M13.5 3v5.5H19" />
    </>
  ),
  text: (
    <>
      <path d="M13.5 3H7.5A2.5 2.5 0 0 0 5 5.5v13A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V8.5Z" />
      <path d="M13.5 3v5.5H19M8.5 12.5h7M8.5 16h5" />
    </>
  ),
  stop: <rect x="6" y="6" width="12" height="12" rx="2.5" />,
  eye: (
    <>
      <path d="M2.75 12C5 7.5 8.25 5.5 12 5.5s7 2 9.25 6.5c-2.25 4.5-5.5 6.5-9.25 6.5s-7-2-9.25-6.5Z" />
      <circle cx="12" cy="12" r="2.75" />
    </>
  ),
  star: <path d="M12.0 3.5 14.4 9.5 20.8 9.9 15.8 14.0 17.4 20.2 12.0 16.8 6.6 20.2 8.2 14.0 3.2 9.9 9.6 9.5Z" />,
  image: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <circle cx="9" cy="9.5" r="1.75" />
      <path d="m3.5 17.5 5-5 3.5 3.5 2.5-2.5 6 6" />
    </>
  ),
  expand: (
    <>
      <path d="M15 4.5h4.5V9M9 19.5H4.5V15" />
      <path d="M19.5 4.5l-6 6M4.5 19.5l6-6" />
    </>
  ),
  braces: (
    <>
      <path d="M8.5 4H8a2.5 2.5 0 0 0-2.5 2.5V10L3.5 12l2 2v3.5A2.5 2.5 0 0 0 8 20h.5" />
      <path d="M15.5 4h.5a2.5 2.5 0 0 1 2.5 2.5V10l2 2-2 2v3.5A2.5 2.5 0 0 1 16 20h-.5" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof icons;
