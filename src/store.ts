import { create } from 'zustand';
import {
  LANG_EXT,
  type AsyncState, type Draft, type EditorTab, type FeedEvent, type FeedTab, type IdentityTab,
  type SaveState, type SessionInfo, type Snippet, type ThemeId, type TreeTab,
} from '@/types';
import {
  describeRepo,
  restoreSession,
  signInWithAppPassword,
  signInWithOAuth,
  signOut as signOutRemote,
} from '@/atproto/session';
import {
  deleteSnippet as deleteSnippetRemote,
  getSnippet,
  listSnippets,
  putSnippet,
  SessionExpiredError,
} from '@/atproto/records';
import { loadCachedLibrary, saveCachedLibrary } from '@/atproto/libraryCache';
import { listFollowingDids } from '@/atproto/follows';
import { connectFirehose, type FirehoseHandle } from '@/atproto/firehose';

const JETSTREAM_HOST = 'jetstream2.us-east.bsky.network';

const THEME_KEY = 'pixlalima.theme';
const DRAFT_KEY = 'pixlalima.draft';
const EDITOR_TAB_KEY = 'pixlalima.editorTab';
const DRAFT_SAVE_DEBOUNCE_MS = 400;

export const EMPTY_DRAFT: Draft = {
  title: '', filename: '', description: '', lang: 'TypeScript',
  tags: [], tagDraft: '', code: '', notes: '',
};

interface Settings {
  /** 1-8. Feed cadence in the simulated case is max(1200, 9000 / feedSpeed) ms. */
  feedSpeed: number;
  showRelay: boolean;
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
  repoBlocks?: number;

  feed: FeedEvent[];
  feedConnected: boolean;
  eventRate: number;
  cursorLag: number;
  following: Set<string>;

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
  clearDraft: () => void;
  loadIntoDraft: (s: Snippet) => void;
  saveSnippet: () => Promise<void>;

  pushFeedEvent: (e: Omit<FeedEvent, 'fresh'>) => void;

  bootstrapSession: () => Promise<void>;
  signInOAuth: (handle: string) => Promise<void>;
  signInAppPassword: (handle: string, appPassword: string) => Promise<void>;
  signOutSession: () => Promise<void>;

  loadLibrary: () => Promise<void>;
  loadRepoStats: () => Promise<void>;
  deleteSnippet: (rkey: string) => Promise<void>;

  loadFollowing: () => Promise<void>;
  connectFeed: () => void;
  forkFeedEvent: (e: FeedEvent) => Promise<void>;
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

function loadEditorTab(): EditorTab {
  const v = localStorage.getItem(EDITOR_TAB_KEY);
  return v === 'code' || v === 'notes' || v === 'meta' ? v : 'code';
}

let draftSaveTimer: ReturnType<typeof setTimeout> | undefined;
let firehoseHandle: FirehoseHandle | undefined;
let forkToken = 0;

function scheduleDraftSave(draft: Draft): void {
  clearTimeout(draftSaveTimer);
  draftSaveTimer = setTimeout(() => {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  }, DRAFT_SAVE_DEBOUNCE_MS);
}

export const useStore = create<State>((set, get) => ({
  theme: loadTheme(),
  identityTab: 'session',
  treeTab: 'lang',
  editorTab: loadEditorTab(),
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
  following: new Set(),

  settings: { feedSpeed: 3, showRelay: true },

  setTheme: (theme) => {
    localStorage.setItem(THEME_KEY, theme);
    document.documentElement.dataset.theme = theme;
    set({ theme });
  },
  setIdentityTab: (identityTab) => set({ identityTab }),
  setTreeTab: (treeTab) => set({ treeTab }),
  setEditorTab: (editorTab) => {
    localStorage.setItem(EDITOR_TAB_KEY, editorTab);
    set({ editorTab });
  },
  setFeedTab: (feedTab) => set({ feedTab }),
  toggleGroup: (name) =>
    set((s) => ({ openGroups: { ...s.openGroups, [name]: !s.openGroups[name] } })),
  openGroup: (name) => set((s) => ({ openGroups: { ...s.openGroups, [name]: true } })),

  patchDraft: (patch) => {
    const draft = { ...get().draft, ...patch };
    set({ draft });
    scheduleDraftSave(draft);
  },
  addTag: (raw) => {
    const tag = raw.trim().replace(/^#/, '').toLowerCase();
    if (!tag) return;
    const { tags } = get().draft;
    get().patchDraft({ tags: tags.includes(tag) ? tags : [...tags, tag], tagDraft: '' });
  },
  removeTag: (tag) => get().patchDraft({ tags: get().draft.tags.filter((t) => t !== tag) }),
  popTag: () => get().patchDraft({ tags: get().draft.tags.slice(0, -1) }),
  clearDraft: () => {
    forkToken++;
    clearTimeout(draftSaveTimer);
    localStorage.removeItem(DRAFT_KEY);
    localStorage.setItem(EDITOR_TAB_KEY, 'code');
    set({ draft: EMPTY_DRAFT, editorTab: 'code' });
  },
  loadIntoDraft: (s) => {
    forkToken++;
    clearTimeout(draftSaveTimer);
    localStorage.setItem(EDITOR_TAB_KEY, 'code');
    const draft: Draft = {
      rkey: s.rkey,
      createdAt: s.createdAt,
      title: s.title,
      filename: s.filename ?? '',
      description: s.description ?? '',
      lang: s.lang,
      tags: [...s.tags],
      tagDraft: '',
      code: s.code,
      notes: s.notes ?? '',
    };
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    set({ editorTab: 'code', draft });
  },

  pushFeedEvent: (e) =>
    set((s) => ({
      feed: [{ ...e, fresh: true }, ...s.feed.map((f) => (f.fresh ? { ...f, fresh: false } : f))]
        .slice(0, 40),
    })),

  bootstrapSession: async () => {
    set({ auth: { loading: true } });
    const session = await restoreSession();
    set({ session, auth: { loading: false } });
    if (session) {
      void get().loadLibrary();
      void get().loadRepoStats();
      void get().loadFollowing();
    }
  },
  signInOAuth: async (handle) => {
    set({ auth: { loading: true } });
    try {
      const session = await signInWithOAuth(handle);
      set({ session, identityTab: 'session', auth: { loading: false } });
      void get().loadLibrary();
      void get().loadRepoStats();
      void get().loadFollowing();
    } catch (err) {
      set({ auth: { loading: false, error: err instanceof Error ? err.message : 'Sign-in failed.' } });
    }
  },
  signInAppPassword: async (handle, appPassword) => {
    set({ auth: { loading: true } });
    try {
      const session = await signInWithAppPassword(handle, appPassword);
      set({ session, identityTab: 'session', auth: { loading: false } });
      void get().loadLibrary();
      void get().loadRepoStats();
      void get().loadFollowing();
    } catch (err) {
      set({ auth: { loading: false, error: err instanceof Error ? err.message : 'Sign-in failed.' } });
    }
  },
  signOutSession: async () => {
    await signOutRemote();
    set({
      session: undefined,
      auth: { loading: false },
      library: [],
      libraryState: { loading: false },
      repoBlocks: undefined,
      following: new Set(),
    });
  },

  saveSnippet: async () => {
    if (get().saveState !== 'idle') return;
    set({ saveState: 'writing', saveError: undefined });
    try {
      const { rev, snippet } = await putSnippet(get().draft);
      clearTimeout(draftSaveTimer);
      const draft = { ...get().draft, rkey: snippet.rkey, createdAt: snippet.createdAt };
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
      set((s) => ({
        draft,
        saveState: 'done',
        lastRev: rev,
        library: [snippet, ...s.library.filter((sn) => sn.rkey !== snippet.rkey)],
      }));
      get().openGroup(snippet.lang);
      const did = get().session?.did;
      if (did) void saveCachedLibrary(did, rev, get().library);
      setTimeout(() => {
        if (get().saveState === 'done') set({ saveState: 'idle' });
      }, 3200);
    } catch (err) {
      if (err instanceof SessionExpiredError) set({ session: undefined });
      set({ saveState: 'idle', saveError: err instanceof Error ? err.message : 'Save failed.' });
    }
  },

  loadLibrary: async () => {
    const did = get().session?.did;
    if (!did) return;

    const cached = await loadCachedLibrary(did);
    if (cached) set({ library: cached.snippets, libraryState: { loading: false } });
    else set({ libraryState: { loading: true } });

    try {
      const snippets = await listSnippets(did);
      set({ library: snippets, libraryState: { loading: false } });
      const rev = get().lastRev ?? '';
      void saveCachedLibrary(did, rev, snippets);
    } catch (err) {
      if (err instanceof SessionExpiredError) set({ session: undefined });
      if (!cached) {
        set({ libraryState: { loading: false, error: err instanceof Error ? err.message : 'Could not load your library.' } });
      }
    }
  },
  loadRepoStats: async () => {
    const session = get().session;
    if (!session) return;
    try {
      const stats = await describeRepo(session.did);
      set({ repoBlocks: stats.blocks, lastRev: stats.rev });
    } catch {
      // Non-fatal — the identity panel just keeps showing its placeholder.
    }
  },
  deleteSnippet: async (rkey) => {
    try {
      await deleteSnippetRemote(rkey);
      set((s) => ({ library: s.library.filter((sn) => sn.rkey !== rkey) }));
      const did = get().session?.did;
      if (did) void saveCachedLibrary(did, get().lastRev ?? '', get().library);
    } catch (err) {
      if (err instanceof SessionExpiredError) set({ session: undefined });
      throw err;
    }
  },

  loadFollowing: async () => {
    const did = get().session?.did;
    if (!did) return;
    try {
      const following = await listFollowingDids(did);
      set({ following });
    } catch {
      // Non-fatal — the FOLLOWING tab just stays empty until the next successful load.
    }
  },
  connectFeed: () => {
    if (firehoseHandle) return;
    firehoseHandle = connectFirehose(JETSTREAM_HOST, {
      onEvent: (e) => get().pushFeedEvent(e),
      onStatus: (connected) => set({ feedConnected: connected }),
      onRate: (eventsPerSecond, cursorLagSeconds) => set({ eventRate: eventsPerSecond, cursorLag: cursorLagSeconds }),
    });
  },
  forkFeedEvent: async (e) => {
    const token = ++forkToken;
    const draft: Draft = {
      title: e.title,
      filename: `forked.${LANG_EXT[e.lang]}`,
      description: `Forked from @${e.handle}`,
      lang: e.lang,
      tags: [],
      tagDraft: '',
      code: '',
      notes: '',
    };
    clearTimeout(draftSaveTimer);
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    set({ editorTab: 'code', draft });

    try {
      const snippet = await getSnippet(e.uri);
      if (forkToken !== token) return;
      const updated = { ...draft, code: snippet.code, notes: snippet.notes ?? '' };
      localStorage.setItem(DRAFT_KEY, JSON.stringify(updated));
      set({ draft: updated });
    } catch {
      // The metadata-only fork still stands — the body just didn't come through.
    }
  },
}));

/** Call once on boot, before first paint, so the stored theme never flashes. */
export function applyStoredTheme(): void {
  document.documentElement.dataset.theme = loadTheme();
}
