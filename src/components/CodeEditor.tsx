import { useEffect, useRef } from 'react';
import { Compartment } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import type { Lang } from '@/types';
import { languageExtension, pixelEditorTheme, syntaxHighlightingExtension } from './codeSetup';
import styles from './CodeEditor.module.css';

interface CodeEditorProps {
  value: string;
  lang: Lang;
  onChange: (value: string) => void;
}

export function CodeEditor({ value, lang, onChange }: CodeEditorProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const languageCompartmentRef = useRef(new Compartment());
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const view = new EditorView({
      doc: value,
      parent: containerRef.current!,
      extensions: [
        history(),
        keymap.of([...defaultKeymap, ...historyKeymap]),
        languageCompartmentRef.current.of(languageExtension(lang)),
        syntaxHighlightingExtension,
        pixelEditorTheme,
        EditorView.lineWrapping,
        EditorView.updateListener.of((update) => {
          if (update.docChanged) onChangeRef.current(update.state.doc.toString());
        }),
      ],
    });
    viewRef.current = view;
    return () => view.destroy();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current !== value) {
      view.dispatch({ changes: { from: 0, to: current.length, insert: value } });
    }
  }, [value]);

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: languageCompartmentRef.current.reconfigure(languageExtension(lang)),
    });
  }, [lang]);

  return <div ref={containerRef} className={styles.editor} />;
}
