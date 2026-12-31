"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Edit3, MessageSquare, Send, Trash2, X } from "lucide-react";
import { useWiki } from "@/components/providers/WikiProvider";
import type { ProfileWallPost, UserProfile, WikiPage } from "@/lib/data/types";
import { isStaff } from "@/lib/permissions";
import { formatDateTime } from "@/lib/utils";
import { WikilinkText } from "@/components/wiki/WikilinkText";
import { SmartSuggestInput } from "@/components/ui/SmartSuggestInput";
import { AvatarWithFrame } from "@/components/profile/AvatarWithFrame";

interface ProfileWallProps {
  profileId: string;
  posts: ProfileWallPost[];
  profilesById: Map<string, UserProfile>;
  pages: WikiPage[];
  accentHex: string;
  accentTextHex: string;
  onAccentTextHex: string;
  cardScopeStyle: React.CSSProperties;
  onPostsChange: (next: ProfileWallPost[]) => void;
}

export function ProfileWall({
  profileId,
  posts,
  profilesById,
  pages,
  accentHex,
  accentTextHex,
  onAccentTextHex,
  cardScopeStyle,
  onPostsChange,
}: ProfileWallProps) {
  const {
    currentUser,
    addProfileWallPost,
    editProfileWallPost,
    removeProfileWallPost,
  } = useWiki();

  const [draft, setDraft] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");
  const [error, setError] = useState<string | null>(null);

  const staff = isStaff(currentUser);
  const isOwner = currentUser?.id === profileId;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      const created = await addProfileWallPost(profileId, draft);
      onPostsChange([created, ...posts]);
      setDraft("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao publicar recado.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveEdit = async (postId: string) => {
    if (!editingText.trim()) return;
    setError(null);
    try {
      const updated = await editProfileWallPost(postId, editingText);
      onPostsChange(posts.map((p) => (p.id === postId ? updated : p)));
      setEditingId(null);
      setEditingText("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao editar recado.");
    }
  };

  const handleDelete = async (post: ProfileWallPost) => {
    if (!confirm("Excluir este recado do mural?")) return;
    setError(null);
    try {
      await removeProfileWallPost(post.id, profileId);
      onPostsChange(posts.filter((p) => p.id !== post.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao excluir recado.");
    }
  };

  return (
    <section className="rounded-2xl border p-5 shadow-sm" style={cardScopeStyle}>
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="font-display flex items-center gap-2 text-lg font-bold">
          <MessageSquare className="h-4 w-4" style={{ color: accentTextHex }} />
          Mural de Recados
        </h2>
        <span className="text-xs text-[var(--text-muted)]">
          {posts.length} {posts.length === 1 ? "recado" : "recados"}
        </span>
      </div>

      {error && (
        <div className="mb-3 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-400">
          {error}
        </div>
      )}

      {currentUser && (
        <form onSubmit={handleSubmit} className="mb-5 space-y-2">
          <SmartSuggestInput
            value={draft}
            onChange={(val) => setDraft(val.slice(0, 1000))}
            pages={pages}
            multiline
            rows={2}
            enableWikilinks
            enableHashTags={false}
            placeholder="Deixe um recado neste mural... (você pode usar [[Nome da Página]])"
            className="w-full rounded-xl border px-3 py-2 text-xs outline-none focus:ring-1"
            style={{
              backgroundColor: "var(--bg-elevated)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-[var(--text-muted)]">
              {draft.length}/1000 caracteres • aceita <code>[[Wikilinks]]</code>
            </span>
            <button
              type="submit"
              disabled={submitting || !draft.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition hover:opacity-90 disabled:opacity-50"
              style={{
                backgroundColor: accentHex,
                color: onAccentTextHex,
              }}
            >
              <Send className="h-3.5 w-3.5" />
              {submitting ? "Enviando..." : "Assinar Mural"}
            </button>
          </div>
        </form>
      )}

      {posts.length === 0 ? (
        <p className="rounded-xl border border-dashed py-6 text-center text-xs text-[var(--text-muted)]" style={{ borderColor: "var(--border-subtle)" }}>
          Nenhum recado ainda. Seja o primeiro a deixar uma mensagem!
        </p>
      ) : (
        <div className="space-y-3">
          {posts.map((post) => {
            const author = profilesById.get(post.author_id);
            const canEdit = currentUser?.id === post.author_id;
            const canDelete = canEdit || isOwner || staff;
            const authorAccent = author?.profile_data?.theme_colors?.accentHex ?? accentHex;

            return (
              <div
                key={post.id}
                className="flex gap-3 rounded-xl border p-3"
                style={{
                  backgroundColor: "var(--bg-elevated)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <Link href={`/profile/${post.author_id}`} className="shrink-0">
                  <AvatarWithFrame
                    src={author?.avatar_url}
                    name={author?.display_name ?? "Membro"}
                    frame={author?.profile_data?.avatar_frame ?? "none"}
                    frameUseAccent={author?.profile_data?.frame_use_accent}
                    accentColor={authorAccent}
                    size="sm"
                  />
                </Link>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Link
                        href={`/profile/${post.author_id}`}
                        className="text-xs font-bold hover:underline"
                        style={{ color: accentTextHex }}
                      >
                        {author?.display_name ?? "Membro"}
                      </Link>
                      {author && (
                        <span
                          className="rounded border px-1.5 py-0.5 text-[9px] font-semibold uppercase"
                          style={{
                            borderColor: "var(--border-subtle)",
                            color: "var(--text-muted)",
                          }}
                        >
                          {author.role}
                        </span>
                      )}
                      <span className="text-[10px] text-[var(--text-muted)]">
                        {formatDateTime(post.created_at)}
                        {post.updated_at !== post.created_at ? " (editado)" : ""}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      {canEdit && editingId !== post.id && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(post.id);
                            setEditingText(post.content);
                          }}
                          className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                          title="Editar recado"
                        >
                          <Edit3 className="h-3 w-3" />
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => void handleDelete(post)}
                          className="rounded p-1 text-[var(--text-muted)] hover:bg-rose-500/15 hover:text-rose-400"
                          title="Excluir recado"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>

                  {editingId === post.id ? (
                    <div className="space-y-2 pt-1">
                      <textarea
                        rows={2}
                        value={editingText}
                        onChange={(e) => setEditingText(e.target.value.slice(0, 1000))}
                        className="w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none"
                        style={{
                          backgroundColor: "var(--bg-surface)",
                          borderColor: "var(--border-subtle)",
                          color: "var(--text-primary)",
                        }}
                      />
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="inline-flex items-center gap-1 rounded border px-2.5 py-1 text-[11px]"
                          style={{ borderColor: "var(--border-subtle)" }}
                        >
                          <X className="h-3 w-3" />
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleSaveEdit(post.id)}
                          className="rounded px-2.5 py-1 text-[11px] font-semibold"
                          style={{
                            backgroundColor: accentHex,
                            color: onAccentTextHex,
                          }}
                        >
                          Salvar
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="profile-themed-prose whitespace-pre-wrap break-words text-xs leading-relaxed text-[var(--text-secondary)]">
                      <WikilinkText text={post.content} pages={pages} />
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
