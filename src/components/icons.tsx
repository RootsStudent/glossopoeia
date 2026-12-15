/* One icon set for the whole workspace: 24px grid, 1.6 stroke, round joins, no fills.
   Each linguistic tool has its own recognisable glyph rather than a generic one. */

export type IconName =
  | 'menu' | 'home' | 'plus' | 'globe' | 'star' | 'search' | 'folder' | 'people' | 'trash' | 'bell' | 'chev' | 'chevl' | 'more'
  | 'grid' | 'list' | 'clock' | 'archive' | 'gear' | 'help' | 'user' | 'languages' | 'compass' | 'cap' | 'library' | 'note' | 'pin'
  | 'dictionary' | 'grammar' | 'phonology' | 'soundchange' | 'writing' | 'syntax' | 'family' | 'docs' | 'arrow' | 'check' | 'close'
  | 'collapse' | 'expand' | 'link' | 'mail' | 'spark' | 'edit' | 'copy'
  | 'tag' | 'collection' | 'wordclass' | 'etymology' | 'morphology' | 'stats' | 'analysis' | 'import' | 'export' | 'table' | 'cards' | 'filter' | 'columns' | 'drag' | 'history' | 'warn';

const PATHS: Record<IconName, React.ReactNode> = {
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  home: <><path d="M4 11 12 4.5 20 11" /><path d="M6.5 9.5V19.5h11V9.5" /><path d="M10 19.5v-5h4v5" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  globe: <><circle cx="12" cy="12" r="8.5" /><path d="M3.5 12h17M12 3.5c2.5 2.5 3.5 5.5 3.5 8.5s-1 6-3.5 8.5c-2.5-2.5-3.5-5.5-3.5-8.5s1-6 3.5-8.5z" /></>,
  star: <path d="M12 4l2.4 5 5.4.7-4 3.8 1 5.4L12 16.3 7.2 18.9l1-5.4-4-3.8 5.4-.7z" />,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></>,
  folder: <path d="M3.5 6.5A1.5 1.5 0 0 1 5 5h4.3l2 2.2H19a1.5 1.5 0 0 1 1.5 1.5v9.8A1.5 1.5 0 0 1 19 20H5a1.5 1.5 0 0 1-1.5-1.5z" />,
  people: <><circle cx="9" cy="8.5" r="3" /><path d="M3.5 19c.7-3.2 2.8-5 5.5-5s4.8 1.8 5.5 5" /><circle cx="17" cy="9.5" r="2.3" /><path d="M16 14.3c2.3.2 3.8 1.7 4.4 4.2" /></>,
  trash: <><path d="M5 7h14M9.5 7V4.5h5V7M7 7l.8 12.5h8.4L17 7" /><path d="M10.5 10.5v6M13.5 10.5v6" /></>,
  bell: <><path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 1.5H5z" /><path d="M10 20.5h4" /></>,
  chev: <path d="M8 10l4 4 4-4" />,
  chevl: <path d="M14 7l-5 5 5 5" />,
  more: <><circle cx="6" cy="12" r=".9" /><circle cx="12" cy="12" r=".9" /><circle cx="18" cy="12" r=".9" /></>,
  grid: <><rect x="4" y="4" width="6.5" height="6.5" rx="1" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="1" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="1" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1" /></>,
  list: <path d="M8.5 6.5H20M8.5 12H20M8.5 17.5H20M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01" />,
  clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>,
  archive: <><rect x="3.5" y="4.5" width="17" height="4" rx="1" /><path d="M5 8.5v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-10M10 12.5h4" /></>,
  gear: <><circle cx="12" cy="12" r="2.8" /><path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4 18 18M6 18l1.6-1.6M16.4 7.6 18 6" /></>,
  help: <><circle cx="12" cy="12" r="8.5" /><path d="M9.6 9.6a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.6M12 16.8h.01" /></>,
  user: <><circle cx="12" cy="8.5" r="3.5" /><path d="M5 20c.9-3.6 3.6-5.5 7-5.5s6.1 1.9 7 5.5" /></>,
  // two speech forms in different scripts: a language
  languages: <><path d="M4 5.5h9.5v7H9l-3 2.5v-2.5H4z" /><path d="M13.5 9.5H20v7h-2v2.5l-3-2.5h-4.5v-4" /><path d="M7 8.3h4M8.5 8.3c0 1.6-.9 2.6-2 3M8.8 9.8c.5.6 1.2 1 2 1.2" /></>,
  compass: <><circle cx="12" cy="12" r="8.5" /><path d="M15.5 8.5l-2 5-5 2 2-5z" /></>,
  cap: <><path d="M3 9.5 12 5l9 4.5-9 4.5z" /><path d="M7 11.6v4.4c1.4 1.3 3.1 2 5 2s3.6-.7 5-2v-4.4M21 9.5v5" /></>,
  library: <><path d="M4.5 19.5V5M8.5 19.5V5M12.5 19.5V7.5" /><path d="M15 8.2l2.9-.8 3.1 11.6-2.9.8z" /><path d="M3 19.5h18" /></>,
  note: <><path d="M5.5 4.5h10l3 3v12h-13z" /><path d="M8.5 10h7M8.5 13.5h7M8.5 17h4" /></>,
  pin: <><path d="M9 4.5h6l-1 5 3 3H7l3-3z" /><path d="M12 12.5v7" /></>,
  // an open book with a headword line
  dictionary: <><path d="M12 6.5c-1.8-1.3-4.6-1.8-7.5-1.5v13c2.9-.3 5.7.2 7.5 1.5 1.8-1.3 4.6-1.8 7.5-1.5V5c-2.9-.3-5.7.2-7.5 1.5z" /><path d="M12 6.5v13M7 9h2.5M14.5 9H17" /></>,
  // a page with a nested outline
  grammar: <><path d="M6 3.5h8l4 4v13H6z" /><path d="M14 3.5v4h4" /><path d="M9 11h6M11 14h4M11 17h4M9 11v6" /></>,
  // a waveform
  phonology: <path d="M3 12h2l1.5-4 2.5 9 2.5-12 2.5 13 2.2-9 1.6 3H21" />,
  // a > b, with an environment slash
  soundchange: <><path d="M4 8.5h6.5M8 5.5l3 3-3 3" /><path d="M20 15.5h-6.5M16 12.5l-3 3 3 3" /><path d="M14.5 4.5l-5 15" /></>,
  // a pen nib over a baseline
  writing: <><path d="M14.5 4.5l5 5-8 8H6.5v-5z" /><path d="M12.5 6.5l5 5M4 20.5h16" /></>,
  // a constituency tree
  syntax: <><circle cx="12" cy="4.5" r="1.6" /><circle cx="6" cy="11.5" r="1.6" /><circle cx="18" cy="11.5" r="1.6" /><circle cx="14.5" cy="19" r="1.6" /><circle cx="21" cy="19" r="1.6" /><path d="M11 5.8l-4 4.4M13 5.8l4 4.4M17.2 12.9l-2 4.6M18.8 12.9l1.6 4.4M6 13.1v6.4" /></>,
  // a family tree: one node over two, each over its own
  family: <><rect x="9" y="3.5" width="6" height="4" rx="1" /><rect x="3.5" y="16.5" width="6" height="4" rx="1" /><rect x="14.5" y="16.5" width="6" height="4" rx="1" /><path d="M12 7.5V12M6.5 16.5V12h11v4.5" /></>,
  // a stack of documents
  docs: <><path d="M8 3.5h7l4 4v10.5H8z" /><path d="M15 3.5v4h4" /><path d="M8 7H5v13.5h11V18" /></>,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  close: <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />,
  collapse: <><rect x="3.5" y="4.5" width="17" height="15" rx="2" /><path d="M9 4.5v15M15.5 10l-2 2 2 2" /></>,
  expand: <><rect x="3.5" y="4.5" width="17" height="15" rx="2" /><path d="M9 4.5v15M13.5 10l2 2-2 2" /></>,
  link: <><path d="M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.3l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1" /></>,
  mail: <><rect x="3.5" y="5.5" width="17" height="13" rx="1.5" /><path d="M4 6.5l8 6 8-6" /></>,
  spark: <path d="M12 3.5v4M12 16.5v4M3.5 12h4M16.5 12h4M6 6l2.6 2.6M15.4 15.4 18 18M6 18l2.6-2.6M15.4 8.6 18 6" />,
  edit: <><path d="M15 4.5l4.5 4.5L9 19.5H4.5V15z" /><path d="M13 6.5l4.5 4.5" /></>,
  copy: <><rect x="8.5" y="8.5" width="11" height="11" rx="1.5" /><path d="M15.5 8.5V5.5a1 1 0 0 0-1-1h-9a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h3" /></>,
  tag: <><path d="M3.5 12.2V4.5h7.7l9 9-7.7 7.7z" /><circle cx="8" cy="9" r="1.4" /></>,
  // stacked index cards
  collection: <><rect x="3.5" y="8" width="13" height="11.5" rx="1.5" /><path d="M7 5h11.5a2 2 0 0 1 2 2v9" /><path d="M7 12.5h6M7 15.5h4" /></>,
  // three shapes sorted into kinds
  wordclass: <><circle cx="7" cy="7" r="3" /><rect x="14" y="4" width="6" height="6" rx="1" /><path d="M7 14l3.5 6h-7z" /><path d="M14 17h6M17 14v6" /></>,
  // a root splitting into branches over time
  etymology: <><path d="M12 20.5V13M12 13 6.5 8M12 13l5.5-5M6.5 8V4M17.5 8V4M6.5 8 3.5 5.5M17.5 8l3-2.5" /><circle cx="12" cy="20.5" r=".6" /></>,
  // a word cut into morphemes
  morphology: <><rect x="3" y="8" width="5.5" height="8" rx="1" /><rect x="9.5" y="8" width="7" height="8" rx="1" /><rect x="17.5" y="8" width="3.5" height="8" rx="1" /><path d="M5.7 5v2M13 5v2M19.2 5v2" /></>,
  stats: <path d="M4 20.5h16M7 20.5V12M11.5 20.5V6M16 20.5v-5.5" />,
  analysis: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5 20.5 20.5M7.5 12.5v-2M10.5 12.5V8M13.5 12.5v-3" /></>,
  import: <><path d="M12 3.5v11M7.5 10l4.5 4.5 4.5-4.5" /><path d="M4.5 15v4.5h15V15" /></>,
  export: <><path d="M12 14.5v-11M7.5 8 12 3.5 16.5 8" /><path d="M4.5 15v4.5h15V15" /></>,
  table: <><rect x="3.5" y="4.5" width="17" height="15" rx="1.5" /><path d="M3.5 9.5h17M3.5 14.5h17M9.5 4.5v15" /></>,
  cards: <><rect x="3.5" y="4.5" width="7.5" height="6.5" rx="1" /><rect x="13" y="4.5" width="7.5" height="6.5" rx="1" /><rect x="3.5" y="13" width="7.5" height="6.5" rx="1" /><rect x="13" y="13" width="7.5" height="6.5" rx="1" /></>,
  filter: <path d="M4 5.5h16l-6.2 7.3v5.7l-3.6 1.8v-7.5z" />,
  columns: <><rect x="3.5" y="4.5" width="17" height="15" rx="1.5" /><path d="M9.2 4.5v15M14.8 4.5v15" /></>,
  drag: <><circle cx="9" cy="6.5" r=".9" /><circle cx="15" cy="6.5" r=".9" /><circle cx="9" cy="12" r=".9" /><circle cx="15" cy="12" r=".9" /><circle cx="9" cy="17.5" r=".9" /><circle cx="15" cy="17.5" r=".9" /></>,
  history: <><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 9" /><path d="M4.5 4.5V9H9M12 8v4.5l3 1.8" /></>,
  warn: <><path d="M12 4 21 19.5H3z" /><path d="M12 10v4.5M12 17h.01" /></>,
};

export function Icon({ name, className }: { name: IconName; className?: string }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className={'w-glyph' + (className ? ' ' + className : '')}>{PATHS[name]}</svg>;
}
