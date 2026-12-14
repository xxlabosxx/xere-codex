"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, Copy, Download, Image as ImageIcon, Loader2, Printer } from "lucide-react";

interface ExportPageButtonProps {
  targetRef: React.RefObject<HTMLElement | null>;
  slug: string;
  title: string;
}

export function ExportPageButton({
  targetRef,
  slug,
  title,
}: ExportPageButtonProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [exportingMode, setExportingMode] = useState<"download" | "copy" | null>(
    null
  );
  const [status, setStatus] = useState<"idle" | "downloaded" | "copied" | "error">(
    "idle"
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const exporting = exportingMode !== null;

  useEffect(() => {
    if (!menuOpen) return;
    const onOutsideClick = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onOutsideClick);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onOutsideClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  const getExportOptions = () => {
    const rootStyles = getComputedStyle(document.documentElement);
    const bgCanvas =
      rootStyles.getPropertyValue("--bg-canvas").trim() || "#0b1019";

    return {
      cacheBust: true,
      pixelRatio: 2,
      backgroundColor: bgCanvas,
      filter: (el: Node) => {
        if (el instanceof HTMLElement) {
          if (el.dataset.exportIgnore === "true") return false;
        }
        return true;
      },
      style: {
        margin: "0",
        backgroundColor: bgCanvas,
      },
    };
  };

  const handleExportPng = async () => {
    const node = targetRef.current;
    if (!node || exporting) return;

    setMenuOpen(false);
    setExportingMode("download");
    setStatus("idle");
    setErrorMsg(null);

    try {
      const { toPng } = await import("html-to-image");
      const dataUrl = await toPng(node, getExportOptions());

      const link = document.createElement("a");
      link.download = `${slug || "pagina"}.png`;
      link.href = dataUrl;
      link.click();

      setStatus("downloaded");
      window.setTimeout(() => setStatus("idle"), 2200);
    } catch {
      setStatus("error");
      setErrorMsg(
        "Não foi possível gerar o PNG (alguma imagem externa pode bloquear captura por CORS). Use Imprimir / PDF."
      );
      window.setTimeout(() => {
        setStatus("idle");
        setErrorMsg(null);
      }, 6000);
    } finally {
      setExportingMode(null);
    }
  };

  const handleCopyPng = async () => {
    const node = targetRef.current;
    if (!node || exporting) return;

    setMenuOpen(false);
    setExportingMode("copy");
    setStatus("idle");
    setErrorMsg(null);

    try {
      if (
        typeof ClipboardItem === "undefined" ||
        !navigator.clipboard?.write
      ) {
        throw new Error("clipboard_unsupported");
      }

      const { toBlob } = await import("html-to-image");
      const blob = await toBlob(node, getExportOptions());
      if (!blob) throw new Error("empty_blob");

      await navigator.clipboard.write([
        new ClipboardItem({ "image/png": blob }),
      ]);

      setStatus("copied");
      window.setTimeout(() => setStatus("idle"), 2200);
    } catch (err) {
      setStatus("error");
      const isUnsupported =
        err instanceof Error && err.message === "clipboard_unsupported";
      setErrorMsg(
        isUnsupported
          ? "Seu navegador não permite copiar imagens diretamente. Use Baixar imagem (PNG)."
          : "Não foi possível copiar a imagem (alguma imagem externa pode bloquear captura por CORS). Tente Baixar PNG ou Imprimir / PDF."
      );
      window.setTimeout(() => {
        setStatus("idle");
        setErrorMsg(null);
      }, 6000);
    } finally {
      setExportingMode(null);
    }
  };

  const handlePrint = () => {
    setMenuOpen(false);
    window.print();
  };

  return (
    <div
      ref={containerRef}
      className="relative print:hidden"
      data-export-ignore="true"
    >
      <button
        type="button"
        onClick={() => setMenuOpen((v) => !v)}
        disabled={exporting}
        className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium text-[var(--text-secondary)] transition hover:border-amber-500/50 hover:bg-[var(--bg-hover)] hover:text-amber-400 disabled:opacity-60"
        style={{ borderColor: "var(--border-subtle)" }}
        title={`Exportar ou imprimir "${title}"`}
        aria-label="Exportar ou imprimir página"
      >
        {exporting ? (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-500" />
            {exportingMode === "copy" ? "Copiando..." : "Gerando..."}
          </>
        ) : status === "copied" ? (
          <>
            <Check className="h-3.5 w-3.5 text-emerald-400" />
            Copiado!
          </>
        ) : status === "downloaded" ? (
          <>
            <Check className="h-3.5 w-3.5 text-emerald-400" />
            Salvo!
          </>
        ) : (
          <>
            <Download className="h-3.5 w-3.5" />
            Exportar
          </>
        )}
      </button>

      {menuOpen && (
        <div
          className="absolute left-0 top-full z-30 mt-1.5 w-52 overflow-hidden rounded-xl border p-1 shadow-2xl backdrop-blur-md sm:left-auto sm:right-0"
          style={{
            backgroundColor: "var(--bg-elevated)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <button
            type="button"
            onClick={() => void handleCopyPng()}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)] hover:text-amber-400"
          >
            <Copy className="h-3.5 w-3.5 shrink-0 text-amber-500" />
            <div>
              <div>Copiar imagem (PNG)</div>
              <div className="text-[10px] font-normal text-[var(--text-muted)]">
                Colar direto no Discord / chat
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => void handleExportPng()}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)] hover:text-amber-400"
          >
            <ImageIcon className="h-3.5 w-3.5 shrink-0 text-amber-500" />
            <div>
              <div>Baixar imagem (PNG)</div>
              <div className="text-[10px] font-normal text-[var(--text-muted)]">
                Ficha inteira em alta resolução
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)] hover:text-amber-400"
          >
            <Printer className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
            <div>
              <div>Imprimir / PDF</div>
              <div className="text-[10px] font-normal text-[var(--text-muted)]">
                Layout limpo para impressão
              </div>
            </div>
          </button>
        </div>
      )}

      {errorMsg && (
        <div
          className="fixed bottom-4 right-4 z-50 max-w-sm rounded-xl border border-rose-500/40 bg-rose-950/95 px-4 py-3 text-xs text-rose-200 shadow-2xl backdrop-blur-md"
        >
          {errorMsg}
        </div>
      )}
    </div>
  );
}
