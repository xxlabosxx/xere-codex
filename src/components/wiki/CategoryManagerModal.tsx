"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, Palette, Plus, Save, Trash2, X } from "lucide-react";
import {
  CATEGORY_COLOR_PRESETS,
  getCategoryBadgeStyle,
} from "@/lib/data/infobox-templates";
import type {
  CategoryFieldSchema,
  CategoryInput,
  WikiCategory,
} from "@/lib/data/types";

interface CategoryFormModalProps {
  open: boolean;
  editingCategory: WikiCategory | null;
  onClose: () => void;
  onSave: (input: CategoryInput) => Promise<void>;
}

export function CategoryFormModal({
  open,
  editingCategory,
  onClose,
  onSave,
}: CategoryFormModalProps) {
  const [label, setLabel] = useState("");
  const [pluralLabel, setPluralLabel] = useState("");
  const [titlePlaceholder, setTitlePlaceholder] = useState("");
  const [color, setColor] = useState(CATEGORY_COLOR_PRESETS[0]);
  const [fields, setFields] = useState<CategoryFieldSchema[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingCategory) {
      setLabel(editingCategory.label);
      setPluralLabel(editingCategory.pluralLabel);
      setTitlePlaceholder(editingCategory.titlePlaceholder);
      setColor(editingCategory.color);
      setFields(editingCategory.fields.map((f) => ({ ...f })));
    } else {
      setLabel("");
      setPluralLabel("");
      setTitlePlaceholder("");
      setColor(CATEGORY_COLOR_PRESETS[0]);
      setFields([
        { key: "subtype", label: "Tipo / Classificação", placeholder: "Classificação" },
        { key: "origin", label: "Origem / Relação", placeholder: "Origem ou vínculo" },
        { key: "status", label: "Status", placeholder: "Status atual" },
      ]);
    }
  }, [open, editingCategory]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim()) {
      setError("Informe o nome da categoria.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await onSave({
        label: label.trim(),
        pluralLabel: pluralLabel.trim() || label.trim(),
        titlePlaceholder:
          titlePlaceholder.trim() || `Nome (${label.trim().toLowerCase()})`,
        color,
        fields: fields.filter((f) => f.label.trim().length > 0),
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao salvar categoria."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[1250] flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border shadow-2xl"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center justify-between border-b px-4 py-3.5 sm:px-6"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <div>
            <h2 className="font-display text-base font-bold sm:text-lg">
              {editingCategory
                ? `Editar Categoria: ${editingCategory.label}`
                : "Nova Categoria"}
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Configure o nome, a cor e os campos padrão da ficha (Infobox).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-hover)]"
            aria-label="Fechar modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6"
        >
          {error && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
                Nome (etiqueta) *
              </label>
              <input
                required
                autoFocus
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Nome da categoria"
                className="w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-amber-500"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-subtle)",
                }}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
                Nome no Plural (cards)
              </label>
              <input
                value={pluralLabel}
                onChange={(e) => setPluralLabel(e.target.value)}
                placeholder={label.trim() || "Título exibido nos cards"}
                className="w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-amber-500"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-subtle)",
                }}
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
              Placeholder do Título ao Criar Página
            </label>
            <input
              value={titlePlaceholder}
              onChange={(e) => setTitlePlaceholder(e.target.value)}
              placeholder="Texto guia do campo título"
              className="w-full rounded-lg border px-3 py-2 text-xs outline-none focus:border-amber-500 sm:text-sm"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-subtle)",
              }}
            />
          </div>

          <div>
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)]">
                <Palette className="h-3.5 w-3.5 text-amber-500" />
                Cor da Categoria
              </label>
              <span
                className="rounded border px-2 py-0.5 text-[10px] font-semibold uppercase"
                style={getCategoryBadgeStyle(color)}
              >
                {label.trim() || "Prévia"}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {CATEGORY_COLOR_PRESETS.map((preset) => {
                const active = color.toLowerCase() === preset.toLowerCase();
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setColor(preset)}
                    className={`h-7 w-7 rounded-full border-2 transition ${
                      active
                        ? "scale-110 border-white ring-2 ring-amber-500/60"
                        : "border-transparent opacity-80 hover:opacity-100"
                    }`}
                    style={{ backgroundColor: preset }}
                    title={preset}
                  />
                );
              })}

              <label
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2 py-1 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                style={{ borderColor: "var(--border-subtle)" }}
                title="Escolher cor personalizada"
              >
                <input
                  type="color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
                />
                <span>Outra</span>
              </label>
            </div>
          </div>

          <div
            className="space-y-2.5 border-t pt-3.5"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--text-muted)]">
                Campos da Ficha Técnica (Infobox)
              </span>
              <button
                type="button"
                onClick={() =>
                  setFields((prev) => [
                    ...prev,
                    { key: "", label: "", placeholder: "" },
                  ])
                }
                className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-xs font-medium text-amber-400 hover:bg-amber-500/20"
              >
                <Plus className="h-3 w-3" />
                Adicionar Campo
              </button>
            </div>

            {fields.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">
                Sem campos fixos (as páginas ainda poderão adicionar campos extras).
              </p>
            ) : (
              <div className="space-y-2">
                {fields.map((field, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 gap-1.5 rounded-lg border p-2 sm:grid-cols-12 sm:items-center sm:border-0 sm:p-0"
                    style={{ borderColor: "var(--border-subtle)" }}
                  >
                    <input
                      value={field.label}
                      onChange={(e) =>
                        setFields((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, label: e.target.value } : item
                          )
                        )
                      }
                      placeholder="Nome do campo"
                      className="rounded-lg border px-2.5 py-1.5 text-xs outline-none focus:border-amber-500 sm:col-span-5"
                      style={{
                        backgroundColor: "var(--bg-canvas)",
                        borderColor: "var(--border-subtle)",
                      }}
                    />
                    <input
                      value={field.placeholder}
                      onChange={(e) =>
                        setFields((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? { ...item, placeholder: e.target.value }
                              : item
                          )
                        )
                      }
                      placeholder="Texto guia (placeholder)"
                      className="rounded-lg border px-2.5 py-1.5 text-xs outline-none focus:border-amber-500 sm:col-span-6"
                      style={{
                        backgroundColor: "var(--bg-canvas)",
                        borderColor: "var(--border-subtle)",
                      }}
                    />
                    <div className="flex justify-end sm:col-span-1">
                      <button
                        type="button"
                        onClick={() =>
                          setFields((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="rounded p-1.5 text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-rose-400"
                        title="Remover campo"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div
            className="flex flex-wrap items-center justify-end gap-2 border-t pt-4"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border px-3.5 py-2 text-xs font-medium hover:bg-[var(--bg-hover)]"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-500 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {saving
                ? "Salvando..."
                : editingCategory
                ? "Salvar Alterações"
                : "Criar Categoria"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface CategoryDeleteModalProps {
  category: WikiCategory | null;
  affectedPagesCount: number;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

export function CategoryDeleteModal({
  category,
  affectedPagesCount,
  onClose,
  onConfirm,
}: CategoryDeleteModalProps) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!category) return null;

  const handleConfirm = async () => {
    setError(null);
    setDeleting(true);
    try {
      await onConfirm();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao excluir categoria."
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[1250] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border p-5 shadow-2xl sm:p-6"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="font-display text-base font-bold sm:text-lg">
              Excluir categoria &ldquo;{category.label}&rdquo;?
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
              {affectedPagesCount > 0 ? (
                <>
                  As <strong>{affectedPagesCount}</strong> página(s) desta
                  categoria <strong>não serão excluídas</strong>: elas
                  continuarão salvas e passarão automaticamente para{" "}
                  <strong className="text-amber-400">Sem categoria</strong>.
                </>
              ) : (
                <>
                  Nenhuma página pertence a esta categoria no momento.
                </>
              )}
            </p>
          </div>
        </div>

        {error && (
          <div className="mt-3 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            {error}
          </div>
        )}

        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={deleting}
            className="rounded-lg border px-3.5 py-2 text-xs font-medium hover:bg-[var(--bg-hover)]"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={deleting}
            className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {deleting ? "Excluindo..." : "Excluir Categoria"}
          </button>
        </div>
      </div>
    </div>
  );
}
