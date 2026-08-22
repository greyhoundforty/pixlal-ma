export type ThemeId = 'kaliber' | 'moonlight' | 'amber' | 'greyprint';

export const THEME_LABELS: Record<ThemeId, string> = {
  kaliber: 'kaliber 2004 (default)',
  moonlight: 'moonlight',
  amber: 'amber',
  greyprint: 'greyprint',
};

/** The three bar colors each swatch previews, in column order. */
export const THEME_SWATCHES: Record<ThemeId, [string, string, string]> = {
  kaliber: ['#b07f8a', '#7d8a6a', '#dcd894'],
  moonlight: ['#7b8bab', '#7a6f96', '#a9cfc8'],
  amber: ['#a97a4e', '#8a7a4e', '#d8c4ae'],
  greyprint: ['#6e6e66', '#5b5b54', '#c22f45'],
};

export type Lang = 'TypeScript' | 'JavaScript' | 'Python' | 'Go' | 'Rust' | 'Bash' | 'SQL';

export const LANGS: Lang[] = ['TypeScript', 'JavaScript', 'Python', 'Go', 'Rust', 'Bash', 'SQL'];

export const LANG_EXT: Record<Lang, string> = {
  TypeScript: 'ts', JavaScript: 'js', Python: 'py', Go: 'go', Rust: 'rs', Bash: 'sh', SQL: 'sql',
};

/** A com.pixlalima.snippet record plus the URI/rkey it lives at. Public-only for v1 — see CLAUDE.md. */
export interface Snippet {
  uri: string;
  rkey: string;
  cid?: string;
  title: string;
  filename?: string;
  lang: Lang;
  description?: string;
  code: string;
  notes?: string;
  tags: string[];
  createdAt: string;
  updatedAt?: string;
}

/** A snippet record seen on the firehose, authored by someone else. */
export interface FeedEvent {
  id: string;
  uri: string;
  did: string;
  handle: string;
  title: string;
  lang: Lang;
  at: number;
  /** Only the newest arrival is fresh; drives the one-shot pxflash. */
  fresh: boolean;
}

export interface Draft {
  rkey?: string;
  /** Set once the draft is first saved (or loaded from an existing snippet) — preserved across edits so re-saving never rewrites the original creation time. */
  createdAt?: string;
  title: string;
  filename: string;
  description: string;
  lang: Lang;
  tags: string[];
  tagDraft: string;
  code: string;
  notes: string;
}

export type SaveState = 'idle' | 'writing' | 'done';
export type TreeTab = 'lang' | 'tag';
export type EditorTab = 'code' | 'notes' | 'meta';
export type FeedTab = 'all' | 'following' | 'lang';
export type IdentityTab = 'session' | 'signin';

export interface SessionInfo {
  did: string;
  handle: string;
  pds: string;
  avatar?: string;
}

export interface AsyncState {
  loading: boolean;
  error?: string;
}
