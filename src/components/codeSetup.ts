import { EditorView } from '@codemirror/view';
import { HighlightStyle, StreamLanguage, syntaxHighlighting, type LanguageSupport } from '@codemirror/language';
import { tags as t } from '@lezer/highlight';
import { javascript } from '@codemirror/lang-javascript';
import { python } from '@codemirror/lang-python';
import { rust } from '@codemirror/lang-rust';
import { sql } from '@codemirror/lang-sql';
import { go } from '@codemirror/legacy-modes/mode/go';
import { shell } from '@codemirror/legacy-modes/mode/shell';
import type { Lang } from '@/types';

/** No line numbers, no gutter, no active-line highlight — the prototype has none. */
export function languageExtension(lang: Lang): LanguageSupport | ReturnType<typeof StreamLanguage.define> {
  switch (lang) {
    case 'TypeScript':
      return javascript({ typescript: true });
    case 'JavaScript':
      return javascript();
    case 'Python':
      return python();
    case 'Rust':
      return rust();
    case 'SQL':
      return sql();
    case 'Go':
      return StreamLanguage.define(go);
    case 'Bash':
      return StreamLanguage.define(shell);
  }
}

/** The README's exact syntax token colors, read through the theme's CSS custom properties. */
export const pixelHighlightStyle = HighlightStyle.define([
  { tag: [t.comment, t.lineComment, t.blockComment], color: 'var(--syn-comment)' },
  { tag: [t.string, t.special(t.string), t.regexp], color: 'var(--syn-string)' },
  { tag: [t.number, t.integer, t.float], color: 'var(--syn-number)' },
  {
    tag: [t.keyword, t.controlKeyword, t.operatorKeyword, t.definitionKeyword, t.moduleKeyword],
    color: 'var(--syn-keyword)',
    fontWeight: '500',
  },
]);

export const syntaxHighlightingExtension = syntaxHighlighting(pixelHighlightStyle);

/** Matches the README's code-surface spec: IBM Plex Mono 13px, line-height 1.65, padding 10px 12px. */
export const pixelEditorTheme = EditorView.theme({
  '&': {
    color: 'var(--syn-plain)',
    backgroundColor: 'var(--ccode)',
    height: '100%',
  },
  '.cm-content': {
    fontFamily: 'var(--font-mono)',
    fontSize: '13px',
    lineHeight: '1.65',
    padding: '10px 12px',
    caretColor: 'var(--accent2)',
  },
  '.cm-cursor, .cm-dropCursor': {
    borderLeftColor: 'var(--accent2)',
  },
  '&.cm-focused': {
    outline: 'none',
  },
  '.cm-scroller': {
    fontFamily: 'inherit',
  },
});
