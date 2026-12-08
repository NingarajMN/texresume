"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { AlertTriangle, Crosshair, Loader2, Maximize2, Minimize2, Sparkles, ZoomIn, ZoomOut } from "lucide-react";
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { inverseSearch } from "@/lib/log-synctex";
import type { SyncTexRecord } from "@/lib/types";

export interface PdfViewerHandle {
  highlight: (record: SyncTexRecord) => void;
}

interface Props {
  pdfBytes: Uint8Array | null;
  pageCount: number;
  synctex: SyncTexRecord[];
  compiling: boolean;
  onInverseSync?: (line: number) => void;
  onAutoFitOnePage?: () => void;
}

/**
 * Individual PDF page canvas with dedicated ref + renderTask cancellation.
 * Eliminates React mount-timing race conditions and PDF.js canvas reuse collisions.
 */
function PdfPageCanvas({
  doc,
  pageNumber,
  scale,
  flashBox,
  totalPages,
  onClickPage,
  registerWrap,
}: {
  doc: PDFDocumentProxy;
  pageNumber: number;
  scale: number;
  flashBox: (SyncTexRecord & { key: number }) | null;
  totalPages: number;
  onClickPage: (pageIndex: number, e: React.MouseEvent<HTMLDivElement>) => void;
  registerWrap: (el: HTMLDivElement | null) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let cancelled = false;
    let renderTask: RenderTask | null = null;

    (async () => {
      try {
        const page = await doc.getPage(pageNumber);
        if (cancelled) return;

        const canvas = canvasRef.current;
        if (!canvas) return;

        const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
        const baseVp = page.getViewport({ scale: 1 });
        const vp = page.getViewport({ scale: scale * dpr });

        canvas.width = Math.floor(vp.width);
        canvas.height = Math.floor(vp.height);
        canvas.style.width = `${Math.floor(baseVp.width * scale)}px`;
        canvas.style.height = `${Math.floor(baseVp.height * scale)}px`;

        const ctx = canvas.getContext("2d");
        if (!ctx || cancelled) return;
        ctx.setTransform(1, 0, 0, 1, 0, 0);

        renderTask = page.render({ canvasContext: ctx, viewport: vp, canvas });
        await renderTask.promise;
      } catch (err) {
        // Ignore expected cancellation when scale or document changes mid-render
        const name = err instanceof Error ? err.name : "";
        if (!cancelled && name !== "RenderingCancelledException") {
          console.error(`[PdfPageCanvas] page ${pageNumber} render failed:`, err);
        }
      }
    })();

    return () => {
      cancelled = true;
      if (renderTask) {
        try {
          renderTask.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, [doc, pageNumber, scale]);

  return (
    <div
      ref={registerWrap}
      onDoubleClick={(e) => onClickPage(pageNumber - 1, e)}
      onClick={(e) => {
        if (e.ctrlKey || e.metaKey) onClickPage(pageNumber - 1, e);
      }}
      className="relative cursor-crosshair overflow-hidden rounded-sm bg-white shadow-[0_14px_45px_rgba(0,0,0,0.55)] ring-1 ring-white/10"
    >
      <canvas ref={canvasRef} className="block" />
      {flashBox && flashBox.page === pageNumber && (
        <div
          key={flashBox.key}
          className="pdf-sync-highlight"
          style={{
            left: `${Math.max(0, flashBox.x * scale - 4)}px`,
            top: `${Math.max(0, (flashBox.y - flashBox.height) * scale - 2)}px`,
            width: `${Math.min(580 * scale, Math.max(80, flashBox.width * scale) + 8)}px`,
            height: `${Math.max(14, flashBox.height * scale + 4)}px`,
          }}
        />
      )}
      <div className="pointer-events-none absolute right-2 bottom-2 rounded bg-black/50 px-1.5 py-0.5 font-mono text-[10px] text-white/80">
        {pageNumber} / {totalPages}
      </div>
    </div>
  );
}

const PdfViewer = forwardRef<PdfViewerHandle, Props>(function PdfViewer(
  { pdfBytes, pageCount, synctex, compiling, onInverseSync, onAutoFitOnePage },
  ref
) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const pageWrapRefs = useRef<Array<HTMLDivElement | null>>([]);
  const [scale, setScale] = useState(1.05);
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [docVersion, setDocVersion] = useState(0);
  const [numPages, setNumPages] = useState(0);
  const [baseWidth, setBaseWidth] = useState(612);
  const [flashBox, setFlashBox] = useState<(SyncTexRecord & { key: number }) | null>(null);
  const [renderError, setRenderError] = useState<string | null>(null);
  const activeTaskRef = useRef<PDFDocumentLoadingTask | null>(null);

  useImperativeHandle(ref, () => ({
    highlight(record: SyncTexRecord) {
      setFlashBox({ ...record, key: Date.now() });
      const el = pageWrapRefs.current[record.page - 1];
      if (el && scrollRef.current) {
        const top = el.offsetTop + Math.max(0, (record.y - 60) * scale);
        scrollRef.current.scrollTo({ top, behavior: "smooth" });
      }
      setTimeout(() => setFlashBox((prev) => (prev?.line === record.line ? null : prev)), 1800);
    },
  }));

  useEffect(() => {
    if (!pdfBytes || pdfBytes.length === 0) return;
    let cancelled = false;
    setRenderError(null);

    (async () => {
      let task: PDFDocumentLoadingTask | null = null;
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

        task = pdfjs.getDocument({ data: pdfBytes.slice() });
        const doc = await task.promise;
        if (cancelled) {
          await task.destroy();
          return;
        }
        const firstPage = await doc.getPage(1);
        const vp = firstPage.getViewport({ scale: 1 });
        if (cancelled) {
          await task.destroy();
          return;
        }

        const prevTask = activeTaskRef.current;
        activeTaskRef.current = task;
        setBaseWidth(vp.width);
        setNumPages(doc.numPages);
        setPdfDoc(doc);
        setDocVersion((v) => v + 1);
        if (prevTask && prevTask !== task) {
          setTimeout(() => {
            prevTask.destroy().catch(() => {});
          }, 500);
        }
      } catch (err) {
        if (task) task.destroy().catch(() => {});
        if (!cancelled) {
          setRenderError(err instanceof Error ? err.message : "Failed to load PDF preview.");
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [pdfBytes]);

  // Destroy active PDF loading task on unmount
  useEffect(() => {
    return () => {
      activeTaskRef.current?.destroy().catch(() => {});
      activeTaskRef.current = null;
    };
  }, []);

  const handlePageClick = (pageIndex: number, e: React.MouseEvent<HTMLDivElement>) => {
    if (!onInverseSync || synctex.length === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const xPt = (e.clientX - rect.left) / scale;
    const yPt = (e.clientY - rect.top) / scale;
    const line = inverseSearch(synctex, pageIndex + 1, xPt, yPt);
    if (line) onInverseSync(line);
  };

  const fitWidth = () => {
    const containerW = scrollRef.current?.clientWidth ?? 680;
    const next = Math.max(0.6, Math.min(1.6, +((containerW - 48) / baseWidth).toFixed(2)));
    setScale(next);
  };

  return (
    <div className="flex h-full flex-col bg-[#0d1220]">
      {/* Viewer Controls Bar */}
      <div className="flex items-center justify-between border-b border-ink-700 bg-ink-900 px-3 py-1.5 text-xs">
        <div className="flex items-center gap-2 text-slate-400">
          <span className="font-medium text-slate-200">
            {numPages > 0 ? `${numPages} page${numPages > 1 ? "s" : ""}` : "Preview"}
          </span>
          {compiling && (
            <span className="inline-flex items-center gap-1 text-[11px] text-brand-300">
              <Loader2 className="h-3 w-3 animate-spin" />
              Compiling...
            </span>
          )}
          {synctex.length > 0 && !compiling && (
            <span
              className="hidden items-center gap-1 rounded bg-ink-800 px-2 py-0.5 text-[11px] text-slate-400 sm:inline-flex"
              title="Double-click anywhere on the PDF to jump to that LaTeX line"
            >
              <Crosshair className="h-3 w-3 text-brand-400" />
              Double-click for SyncTeX
            </span>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setScale((s) => Math.max(0.6, +(s - 0.15).toFixed(2)))}
            className="rounded p-1 text-slate-400 hover:bg-ink-800 hover:text-white"
            title="Zoom out"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <span className="w-11 text-center font-mono text-[11px] text-slate-300">{Math.round(scale * 100)}%</span>
          <button
            type="button"
            onClick={() => setScale((s) => Math.min(2.0, +(s + 0.15).toFixed(2)))}
            className="rounded p-1 text-slate-400 hover:bg-ink-800 hover:text-white"
            title="Zoom in"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={fitWidth}
            className="rounded px-1.5 py-1 text-[11px] text-slate-400 hover:bg-ink-800 hover:text-white"
            title="Fit width"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setScale(1.0)}
            className="rounded px-1.5 py-1 text-[11px] text-slate-400 hover:bg-ink-800 hover:text-white"
            title="Reset 100%"
          >
            <Minimize2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* 1-Page Overflow Alert Banner */}
      {pageCount > 1 && (
        <div className="flex items-center justify-between gap-2 border-b border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-200">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
            <span>
              Resume spilled onto <strong>{pageCount} pages</strong>. Most recruiters prefer a crisp 1-page resume.
            </span>
          </div>
          {onAutoFitOnePage && (
            <button
              type="button"
              onClick={onAutoFitOnePage}
              className="inline-flex shrink-0 items-center gap-1 rounded bg-amber-500/20 px-2 py-0.5 font-medium text-amber-100 ring-1 ring-amber-400/40 hover:bg-amber-500/30"
            >
              <Sparkles className="h-3 w-3" />
              Auto-Fit 1 Page
            </button>
          )}
        </div>
      )}

      {/* Scrollable PDF Canvas Container */}
      <div ref={scrollRef} className="scroll-thin relative flex-1 overflow-auto p-5">
        {!pdfDoc && !renderError && (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-slate-400">
            <Loader2 className="h-6 w-6 animate-spin text-brand-400" />
            <p className="text-sm">Compiling LaTeX resume...</p>
          </div>
        )}

        {renderError && (
          <div className="mx-auto max-w-md rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-xs text-red-200">
            PDF Render Error: {renderError}
          </div>
        )}

        {pdfDoc && numPages > 0 && (
          <div className="mx-auto flex flex-col items-center gap-5">
            {Array.from({ length: numPages }, (_, idx) => (
              <PdfPageCanvas
                key={`${docVersion}-${idx}`}
                doc={pdfDoc}
                pageNumber={idx + 1}
                scale={scale}
                flashBox={flashBox}
                totalPages={numPages}
                onClickPage={handlePageClick}
                registerWrap={(el) => {
                  pageWrapRefs.current[idx] = el;
                }}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
});

export default PdfViewer;
