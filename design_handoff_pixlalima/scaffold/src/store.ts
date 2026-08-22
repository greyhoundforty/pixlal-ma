import { create } from 'zustand';
import type {
  AsyncState, Draft, EditorTab, FeedEvent, FeedTab, IdentityTab,
  SaveState, SessionInfo, Snippet, ThemeId, TreeTab, Visibility,
} from '@/types';

const THEME_KEY = 'pixlalima.theme';
const DRAFT_KEY = 'pixlalima.draft';

export const EMPTY_DRAFT: Draft = {
  title: '', filename: '', description: '', lang: 'TypeScript',
  tags: [], tagDraft: '', code: '', notes: '',
};

interface Settings {
  /** 1-8. Feed cadence in the simulated case is max(1200, 9000 / feedSpeed) ms. */
  feedSpeed: number;
  showRelay: boolean;
  defaultVisibility: Visibility;
}

interface State {
  theme: ThemeId;
  identityTab: IdentityTab;
  treeTab: TreeTab;
  editorTab: EditorTab;
  feedTab: FeedTab;
  /** Keyed by group NAME, never index, so it survives a grouping-mode switch. */
  openGroups: Record<string, boolean>;

  session?: SessionInfo;
  auth: AsyncState;

  draft: Draft;
  saveState: SaveState;
  saveError?: string;
  lastRev?: string;

  library: Snippet[];
  libraryState: AsyncState;

  feed: FeedEvent[];
  feedConnected: boolean;
  eventRate: number;
  cursorLag: number;

  settings: Settings;

  setTheme: (t: ThemeId) => void;
  setIdentityTab: (t: IdentityTab) => void;
  setTreeTab: (t: TreeTab) => void;
  setEditorTab: (t: EditorTab) => void;
  setFeedTab: (t: FeedTab) => void;
  toggleGroup: (name: string) => void;
  openGroup: (name: string) => void;

  patchDraft: (patch: Partial<Draft>) => void;
  addTag: (raw: string) => void;
  removeTag: (tag: string) => void;
  popTag: () => void;
  toggleVisibility: () => void;
  clearDraft: () => void;
  loadIntoDraft: (s: Snippet) => void;

  pushFeedEvent: (e: Omit<FeedEvent, 'fresh'>) => void;
}

function loadTheme(): ThemeId {
  const v = localStorage.getItem(THEME_KEY);
  return v === 'moonlight' || v === 'amber' || v === 'greyprint' ? v : 'kaliber';
}

function loadDraft(): Draft {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    return raw ? { ...EMPTY_DRAFT, ...(JSON.parse(raw) as Draft) } : EMPTY_DRAFT;
  } catch {
    return EMPTY_DRAFT;
  }
}

export const useStore = create<State>((set, get) => ({
  theme: loadTheme(),
  identityTab: 'session',
  treeTab: 'lang',
  editorTab: 'code',
  feedTab: 'all',
  openGroups: {},

  auth: { loading: false },

  draft: loadDraft(),
  saveState: 'idle',

  library: [],
  libraryState: { loading: false },

  feed: [],
  feedConnected: false,
  eventRate: 0,
  cursorLag: 0,

  settings: { feedSpeed: 3, showRelay: true, defaultVisibility: 'public' },

  setTheme: (theme) => {
    localStorage.setItem(THEME_KEY, theme);
    document.documentElement.dataset.theme = theme;
    set({ theme });
  },
  setIdentityTab: (identityTab) => set({ identityTab }),
  setTreeTab: (treeTab) => set({ treeTab }),
  setEditorTab: (editorTab) => set({ editorTab }),
  setFeedTab: (feedTab) => set({ feedTab }),
  toggleGroup: (name) =>
    set((s) => ({ openGroups: { ...s.openGroups, [name]: !s.openGroups[name] } })),
  openGroup: (name) => set((s) => ({ openGroups: { ...s.openGroups, [name]: true } })),

  patchDraft: (patch) => {
    const draft = { ...get().draft, ...patch };
    set({ draft });
    // Phase 3: debounce this instead of writing on every keystroke.
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  },
  addTag: (raw) => {
    const tag = raw.trim().replace(/^#/, '').toLowerCase();
    if (!tag) return;
    const { tags } = get().draft;
    get().patchDraft({ tags: tags.includes(tag) ? tags : [...tags, tag], tagDraft: '' });
  },
  removeTag: (tag) => get().patchDraft({ tags: get().draft.tags.filter((t) => t !== tag) }),
  popTag: () => get().patchDraft({ tags: get().draft.tags.slice(0, -1) }),
  toggleVisibility: () => {
    const current = get().draft.visibility ?? get().settings.defaultVisibility;
    get().patchDraft({ visibility: current === 'public' ? 'private' : 'public' });
  },
  clearDraft: () => {
    localStorage.removeItem(DRAFT_KEY);
    set({ draft: EMPTY_DRAFT, editorTab: 'code' });
  },
  loadIntoDraft: (s) =>
    set({
      editorTab: 'code',
      draft: {
        rkey: s.rkey,
        title: s.title,
        filename: s.filename ?? '',
        description: s.description ?? '',
        lang: s.lang,
        tags: [...s.tags],
        tagDraft: '',
        code: s.code,
        notes: s.notes ?? '',
        visibility: s.visibility,
      },
    }),

  pushFeedEvent: (e) =>
    set((s) => ({
      feed: [{ ...e, fresh: true }, ...s.feed.map((f) => (f.fresh ? { ...f, fresh: false } : f))]
        .slice(0, 40),
    })),
}));

/** Call once on boot, before first paint, so the stored theme never flashes. */
export function applyStoredTheme(): void {
  document.documentElement.dataset.theme = loadTheme();
}
