"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { autocompletion } from "@codemirror/autocomplete";
import { indentWithTab } from "@codemirror/commands";
import { lintGutter, linter, type Diagnostic } from "@codemirror/lint";
import { Compartment, EditorState, StateEffect, StateField } from "@codemirror/state";
import { oneDark } from "@codemirror/theme-one-dark";
import { Decoration, type DecorationSet, EditorView, keymap } from "@codemirror/view";
import { basicSetup } from "codemirror";
import { latex } from "codemirror-lang-latex";
import { lintLatexSource } from "@/lib/latex-escape";
import type { LatexDiagnostic } from "@/lib/types";

export interface CodeEditorHandle {
  goToLine: (line: number, flash?: boolean) => void;
  replaceLine: (line: number, text: string) => void;
  getValue: () => string;
  focus: () => void;
}

interface Props {
  value: string;
  onChange: (value: string) => void;
  onCompileShortcut?: () => void;
  onCursorLine?: (line: number) => void;
  compileDiagnostics: LatexDiagnostic[];
  readOnly?: boolean;
}

const flashEffect = StateEffect.define<number | null>();
const errorLinesEffect = StateEffect.define<number[]>();

const flashField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(deco, tr) {
    deco = deco.map(tr.changes);
    for (const e of tr.effects) {
      if (e.is(flashEffect)) {
        if (e.value === null) return Decoration.none;
        const line = tr.state.doc.line(Math.min(Math.max(1, e.value), tr.state.doc.lines));
        return Decoration.set([Decoration.line({ class: "cm-sync-flash" }).range(line.from)]);
      }
    }
    return deco;
  },
  provide: (f) => EditorView.decorations.from(f),
});

const errorField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(deco, tr) {
    deco = deco.map(tr.changes);
    for (const e of tr.effects) {
      if (e.is(errorLinesEffect)) {
        const ranges = [...new Set(e.value)]
          .filter((l) => l >= 1 && l <= tr.state.doc.lines)
          .sort((a, b) => a - b)
          .map((l) => Decoration.line({ class: "cm-error-line" }).range(tr.state.doc.line(l).from));
        return Decoration.set(ranges);
      }
    }
    return deco;
  },
  provide: (f) => EditorView.decorations.from(f),
});

const RESUME_SNIPPETS = [
  { label: "\\resumeItem", type: "function", apply: "\\resumeItem{}", detail: "Bullet point" },
  { label: "\\resumeSubheading", type: "function", apply: "\\resumeSubheading{Role}{Dates}{Company}{Location}", detail: "Job / school heading" },
  { label: "\\resumeProjectHeading", type: "function", apply: "\\resumeProjectHeading{\\textbf{Project} $|$ \\emph{Stack}}{2025}", detail: "Project heading" },
  { label: "\\resumeSection", type: "function", apply: "\\resumeSection{Section}", detail: "Section title with rule" },
  { label: "\\resumeBulletListStart", type: "keyword", apply: "\\resumeBulletListStart\n  \\resumeItem{}\n\\resumeBulletListEnd", detail: "Bullet list" },
  { label: "\\href", type: "function", apply: "\\href{https://}{text}", detail: "Hyperlink" },
];

const editorTheme = EditorView.theme({
  "&": { backgroundColor: "#0b0f19" },
  ".cm-gutters": { backgroundColor: "#0b0f19", borderRight: "1px solid #1d2539", color: "#4b5563" },
  ".cm-activeLineGutter": { backgroundColor: "#141a2b" },
  ".cm-activeLine": { backgroundColor: "rgba(139,92,246,0.06)" },
  ".cm-tooltip": { backgroundColor: "#141a2b", border: "1px solid #2a3450" },
});

function toCmDiagnostics(view: EditorView, list: LatexDiagnostic[]): Diagnostic[] {
  const doc = view.state.doc;
  return list
    .filter((d) => d.line && d.line >= 1 && d.line <= doc.lines)
    .map((d) => {
      const line = doc.line(d.line!);
      return {
        from: line.from,
        to: Math.max(line.from, line.to),
        severity: d.severity,
        message: `${d.title} — ${d.suggestion}`,
        source: "TeXResume",
      };
    });
}

const CodeEditor = forwardRef<CodeEditorHandle, Props>(function CodeEditor(
  { value, onChange, onCompileShortcut, onCursorLine, compileDiagnostics, readOnly },
  ref
) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  const onCompileRef = useRef(onCompileShortcut);
  const onCursorRef = useRef(onCursorLine);
  const diagRef = useRef(compileDiagnostics);
  const readOnlyComp = useRef(new Compartment());
  const lastCursorLine = useRef<number>(0);

  onChangeRef.current = onChange;
  onCompileRef.current = onCompileShortcut;
  onCursorRef.current = onCursorLine;
  diagRef.current = compileDiagnostics;

  useEffect(() => {
    if (!hostRef.current) return;
    const state = EditorState.create({
      doc: value,
      extensions: [
        basicSetup,
        latex({ enableLinting: false, autoCloseTags: true, enableTooltips: true }),
        autocompletion({
          override: undefined,
        }),
        EditorState.languageData.of(() => [
          {
            autocomplete: (ctx: import("@codemirror/autocomplete").CompletionContext) => {
              const word = ctx.matchBefore(/\\[a-zA-Z]*/);
              if (!word || (word.from === word.to && !ctx.explicit)) return null;
              return { from: word.from, options: RESUME_SNIPPETS, validFor: /^\\[a-zA-Z]*$/ };
            },
          },
        ]),
        oneDark,
        editorTheme,
        EditorView.lineWrapping,
        flashField,
        errorField,
        lintGutter(),
        linter(
          (view) => {
            const local = lintLatexSource(view.state.doc.toString());
            const merged = [...diagRef.current, ...local];
            const seen = new Set<string>();
            const unique = merged.filter((d) => {
              const k = `${d.line}:${d.title}`;
              if (seen.has(k)) return false;
              seen.add(k);
              return true;
            });
            return toCmDiagnostics(view, unique);
          },
          { delay: 450 }
        ),
        keymap.of([
          indentWithTab,
          {
            key: "Mod-s",
            preventDefault: true,
            run: () => {
              onCompileRef.current?.();
              return true;
            },
          },
          {
            key: "Mod-Enter",
            preventDefault: true,
            run: () => {
              onCompileRef.current?.();
              return true;
            },
          },
        ]),
        readOnlyComp.current.of(EditorState.readOnly.of(Boolean(readOnly))),
        EditorView.updateListener.of((u) => {
          if (u.docChanged) onChangeRef.current(u.state.doc.toString());
          if (u.selectionSet || u.docChanged) {
            const line = u.state.doc.lineAt(u.state.selection.main.head).number;
            if (line !== lastCursorLine.current) {
              lastCursorLine.current = line;
              onCursorRef.current?.(line);
            }
          }
        }),
      ],
    });
    const view = new EditorView({ state, parent: hostRef.current });
    viewRef.current = view;
    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync external value changes (template switch, form edits, imports) without clobbering typing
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
      effects: readOnlyComp.current.reconfigure(EditorState.readOnly.of(Boolean(readOnly))),
    });
  }, [readOnly]);

  // Highlight compile error lines
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: errorLinesEffect.of(
        compileDiagnostics.filter((d) => d.severity === "error" && d.line).map((d) => d.line!)
      ),
    });
  }, [compileDiagnostics]);

  useImperativeHandle(ref, () => ({
    goToLine(line: number, flash = true) {
      const view = viewRef.current;
      if (!view) return;
      const l = view.state.doc.line(Math.min(Math.max(1, line), view.state.doc.lines));
      view.dispatch({
        selection: { anchor: l.from },
        effects: [EditorView.scrollIntoView(l.from, { y: "center" }), ...(flash ? [flashEffect.of(line)] : [])],
      });
      view.focus();
      if (flash) setTimeout(() => view.dispatch({ effects: flashEffect.of(null) }), 1700);
    },
    replaceLine(line: number, text: string) {
      const view = viewRef.current;
      if (!view || line < 1 || line > view.state.doc.lines) return;
      const l = view.state.doc.line(line);
      view.dispatch({ changes: { from: l.from, to: l.to, insert: text } });
    },
    getValue: () => viewRef.current?.state.doc.toString() ?? "",
    focus: () => viewRef.current?.focus(),
  }));

  return <div ref={hostRef} className="h-full w-full overflow-hidden" />;
});

export default CodeEditor;
