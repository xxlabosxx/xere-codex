"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Check,
  Copy,
  ExternalLink,
  Globe,
  History,
  Link as LinkIcon,
  RefreshCw,
  RotateCcw,
  Settings,
  Shield,
  ShieldAlert,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";
import { ObsidianImportPanel } from "@/components/admin/ObsidianImportPanel";
import { AvatarWithFrame } from "@/components/profile/AvatarWithFrame";
import { useWiki } from "@/components/providers/WikiProvider";
import type { AuditEntityType, UserProfile, UserRole } from "@/lib/data/types";
import {
  optimizeImageForStorage,
  validateImageFile,
} from "@/lib/media/image-optimizer";
import {
  canApproveUsers,
  canAssignRoles,
  canManageSettings,
  canViewAuditLogs,
} from "@/lib/permissions";
import { formatDateTime } from "@/lib/utils";

type AdminTab = "users" | "audit" | "trash" | "import" | "settings";

function AdminContent() {
  const searchParams = useSearchParams();
  const initialTab = (searchParams.get("tab") as AdminTab) || "users";

  const {
    currentUser,
    profiles,
    settings,
    pages,
    deletedPages,
    deletedPins,
    auditLogs,
    auditLogsTotalCount,
    loadMoreAuditLogs,
    approveUser,
    changeUserRole,
    setUserStatus,
    deleteUser,
    restorePage,
    restorePin,
    updateSettings,
    regenerateInviteToken,
  } = useWiki();

  const canApprove = canApproveUsers(currentUser);
  const isAdminUser = canAssignRoles(currentUser);
  const canAudit = canViewAuditLogs(currentUser);
  const canSettings = canManageSettings(currentUser);

  const [activeTab, setActiveTab] = useState<AdminTab>(initialTab);
  const [auditFilter, setAuditFilter] = useState<AuditEntityType | "all">("all");
  const [loadingMoreLogs, setLoadingMoreLogs] = useState(false);
  const [roleChoices, setRoleChoices] = useState<Record<string, UserRole>>({});
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [pendingDeleteUser, setPendingDeleteUser] =
    useState<UserProfile | null>(null);
  const [deletingUser, setDeletingUser] = useState(false);
  const [deleteUserError, setDeleteUserError] = useState<string | null>(null);

  // Settings form
  const [worldName, setWorldName] = useState(settings.world_name);
  const [description, setDescription] = useState(settings.description);
  const [logoUrl, setLogoUrl] = useState(settings.logo_url ?? "");
  const [logoError, setLogoError] = useState<string | null>(null);
  const [processingLogo, setProcessingLogo] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSaved, setSettingsSaved] = useState(false);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setWorldName(settings.world_name);
    setDescription(settings.description);
    setLogoUrl(settings.logo_url ?? "");
  }, [settings.world_name, settings.description, settings.logo_url]);

  const filteredAuditLogs = useMemo(() => {
    if (auditFilter === "all") return auditLogs;
    return auditLogs.filter((l) => l.entity_type === auditFilter);
  }, [auditFilter, auditLogs]);

  const pagesById = useMemo(
    () => new Map(pages.map((p) => [p.id, p])),
    [pages]
  );

  const pagesByLowerTitle = useMemo(
    () => new Map(pages.map((p) => [p.title.toLowerCase(), p])),
    [pages]
  );

  const deletedPagesById = useMemo(
    () => new Map(deletedPages.map((p) => [p.id, p])),
    [deletedPages]
  );

  const ACTION_LABELS: Record<string, string> = {
    "page.created": "Página criada",
    "page.updated": "Página editada",
    "page.deleted": "Página excluída",
    "page.restored": "Página restaurada",
    "page.reverted": "Página revertida",
    "page.spoiler_access_changed": "Acesso de spoiler alterado",
    "map.uploaded": "Mapa enviado",
    "map.updated": "Mapa atualizado",
    "pin.created": "Pin criado no mapa",
    "pin.updated": "Pin editado",
    "pin.deleted": "Pin excluído",
    "pin.restored": "Pin restaurado",
    "user.approved": "Membro aprovado",
    "user.role_changed": "Cargo alterado",
    "user.revoked": "Acesso revogado",
    "user.reactivated": "Acesso reativado",
    "user.deleted": "Usuário excluído",
    "settings.updated": "Configurações atualizadas",
    "settings.invite_rotated": "Link de convite regenerado",
    "obsidian.imported": "Vault Obsidian importado",
  };

  const formatMetadata = (meta: Record<string, unknown>): string => {
    const parts: string[] = [];
    if (meta.title) parts.push(`"${String(meta.title)}"`);
    if (meta.label) parts.push(`"${String(meta.label)}"`);
    if (meta.name) parts.push(`"${String(meta.name)}"`);
    if (meta.display_name) parts.push(String(meta.display_name));
    if (meta.version) parts.push(`v${String(meta.version)}`);
    if (meta.to_version) parts.push(`para v${String(meta.to_version)}`);
    if (meta.role) parts.push(`cargo: ${String(meta.role)}`);
    if (meta.new_role) parts.push(`novo cargo: ${String(meta.new_role)}`);
    if (meta.created !== undefined) {
      parts.push(
        `${String(meta.created)} criadas, ${String(meta.updated ?? 0)} atualizadas, ${String(meta.skipped ?? 0)} puladas`
      );
    }
    return parts.join(" • ") || "—";
  };

  const profilesById = useMemo(
    () => new Map(profiles.map((p) => [p.id, p])),
    [profiles]
  );

  if (!canApprove && !canAudit) {
    return (
      <div className="mx-auto max-w-xl p-8 text-center">
        <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-rose-400" />
        <h1 className="font-display text-xl font-bold">Área Restrita</h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">
          Apenas Mestres e Administradores podem acessar o painel de moderação.
        </p>
      </div>
    );
  }

  const pendingUsers = profiles.filter((p) => p.status === "pending");
  const memberUsers = profiles.filter((p) => p.status !== "pending");

  const inviteUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/invite/${settings.invite_token}`
      : `/invite/${settings.invite_token}`;

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setLogoError(null);
    const validationErr = validateImageFile(file, 2 * 1024 * 1024);
    if (validationErr) {
      setLogoError(validationErr);
      return;
    }

    setProcessingLogo(true);
    try {
      const optimized = await optimizeImageForStorage(file, {
        maxWidth: 128,
        quality: 0.9,
      });
      setLogoUrl(optimized.dataUrl);
      setSettingsSaved(false);
    } catch {
      setLogoError("Não foi possível processar a imagem selecionada.");
    } finally {
      setProcessingLogo(false);
    }
  };

  const handleConfirmDeleteUser = async () => {
    if (!pendingDeleteUser || deletingUser) return;
    setDeletingUser(true);
    setDeleteUserError(null);
    try {
      await deleteUser(pendingDeleteUser.id, {
        display_name: pendingDeleteUser.display_name,
        email: pendingDeleteUser.email ?? undefined,
      });
      setPendingDeleteUser(null);
    } catch (err) {
      setDeleteUserError(
        err instanceof Error
          ? err.message
          : "Não foi possível excluir o usuário."
      );
    } finally {
      setDeletingUser(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsSaved(false);
    setLogoError(null);
    try {
      await updateSettings({
        world_name: worldName.trim(),
        description: description.trim(),
        logo_url: logoUrl.trim() || null,
      });
      setSettingsSaved(true);
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 lg:p-8">
      <div>
        <h1 className="font-display text-2xl font-bold">
          Administração e Moderação
        </h1>
        <p className="text-xs text-[var(--text-muted)]">
          Aprove jogadores pelo link de convite, atribua Mestres, consulte o log de auditoria e restaure exclusões.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b pb-3" style={{ borderColor: "var(--border-subtle)" }}>
        <button
          onClick={() => setActiveTab("users")}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition ${
            activeTab === "users"
              ? "bg-[var(--accent-soft)] text-amber-400"
              : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
          }`}
        >
          <Users className="h-3.5 w-3.5" />
          Membros & Convites
          {pendingUsers.length > 0 && (
            <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-black">
              {pendingUsers.length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab("audit")}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition ${
            activeTab === "audit"
              ? "bg-[var(--accent-soft)] text-amber-400"
              : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
          }`}
        >
          <History className="h-3.5 w-3.5" />
          Log de Auditoria ({auditLogsTotalCount})
        </button>

        <button
          onClick={() => setActiveTab("trash")}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition ${
            activeTab === "trash"
              ? "bg-[var(--accent-soft)] text-amber-400"
              : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
          }`}
        >
          <Trash2 className="h-3.5 w-3.5" />
          Lixeira ({deletedPages.length + deletedPins.length})
        </button>

        {isAdminUser && (
          <button
            onClick={() => setActiveTab("import")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition ${
              activeTab === "import"
                ? "bg-[var(--accent-soft)] text-amber-400"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
            }`}
          >
            <Upload className="h-3.5 w-3.5" />
            Importar Obsidian
          </button>
        )}

        {canSettings && (
          <button
            onClick={() => setActiveTab("settings")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition ${
              activeTab === "settings"
                ? "bg-[var(--accent-soft)] text-amber-400"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
            }`}
          >
            <Settings className="h-3.5 w-3.5" />
            Configurações do Mundo
          </button>
        )}
      </div>

      {/* Aba Usuários & Convites */}
      {activeTab === "users" && (
        <div className="space-y-6">
          {/* Card do Link de Convite */}
          <div
            className="rounded-2xl border p-5"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display flex items-center gap-2 text-base font-bold">
                  <LinkIcon className="h-4 w-4 text-amber-500" />
                  Link Privado de Convite
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  Apenas quem abrir este link pode solicitar entrada. Após o cadastro, um Mestre ou Admin precisa aceitar aqui abaixo.
                </p>
              </div>
              {isAdminUser && (
                <button
                  onClick={() => void regenerateInviteToken()}
                  className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs hover:bg-[var(--bg-hover)]"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Gerar Novo Link
                </button>
              )}
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <input
                readOnly
                value={inviteUrl}
                className="font-mono-code flex-1 rounded-lg border px-3 py-2 text-xs"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-subtle)",
                }}
              />
              <button
                onClick={handleCopyInvite}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-500"
              >
                {copiedInvite ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Copiado!
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copiar Convite
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Fila de Aprovação */}
          <div
            className="rounded-2xl border p-5"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <h2 className="font-display mb-3 text-base font-bold">
              Solicitações Aguardando Aprovação ({pendingUsers.length})
            </h2>
            {pendingUsers.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">
                Nenhuma solicitação pendente no momento.
              </p>
            ) : (
              <div className="space-y-2">
                {pendingUsers.map((user) => {
                  const chosenRole = roleChoices[user.id] ?? "player";
                  return (
                    <div
                      key={user.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3"
                      style={{
                        backgroundColor: "var(--bg-canvas)",
                        borderColor: "var(--border-subtle)",
                      }}
                    >
                      <div>
                        <div className="text-sm font-semibold">
                          {user.display_name}
                        </div>
                        <div className="text-xs text-[var(--text-muted)]">
                          {user.email} • Solicitou em {formatDateTime(user.created_at)}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {isAdminUser && (
                          <select
                            value={chosenRole}
                            onChange={(e) =>
                              setRoleChoices((prev) => ({
                                ...prev,
                                [user.id]: e.target.value as UserRole,
                              }))
                            }
                            className="rounded-lg border px-2.5 py-1.5 text-xs outline-none"
                            style={{
                              backgroundColor: "var(--bg-surface)",
                              borderColor: "var(--border-subtle)",
                            }}
                          >
                            <option value="player">Cargo: Jogador</option>
                            <option value="gm">Cargo: Mestre (GM)</option>
                            <option value="admin">Cargo: Admin</option>
                          </select>
                        )}
                        <button
                          onClick={() =>
                            void approveUser(
                              user.id,
                              isAdminUser ? chosenRole : "player"
                            )
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Aceitar na Mesa
                        </button>
                        {isAdminUser && user.id !== currentUser?.id && (
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteUserError(null);
                              setPendingDeleteUser(user);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 px-2.5 py-1.5 text-xs font-medium text-rose-400 transition hover:bg-rose-500/10"
                            title={`Excluir ${user.display_name}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Excluir
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Lista de Membros */}
          <div
            className="rounded-2xl border p-5"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <h2 className="font-display mb-3 flex items-center gap-2 text-base font-bold">
              <Shield className="h-4 w-4 text-amber-500" />
              Membros da Wiki ({memberUsers.length})
            </h2>
            <div className="space-y-2">
              {memberUsers.map((user) => (
                <div
                  key={user.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3 text-xs"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-subtle)",
                  }}
                >
                  <div className="flex items-center gap-3">
                    <Link href={`/profile/${user.id}`} className="shrink-0">
                      <AvatarWithFrame
                        src={user.avatar_url}
                        name={user.display_name}
                        frame={user.profile_data?.avatar_frame ?? "none"}
                        frameUseAccent={user.profile_data?.frame_use_accent}
                        accentColor={user.profile_data?.theme_colors?.accentHex}
                        size="sm"
                      />
                    </Link>
                    <div>
                      <div className="flex items-center gap-2 text-sm font-semibold">
                        <Link
                          href={`/profile/${user.id}`}
                          className="hover:text-amber-400 hover:underline"
                        >
                          {user.display_name}
                        </Link>
                        {user.status === "revoked" && (
                          <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] text-rose-400">
                            Revogado
                          </span>
                        )}
                      </div>
                      <div className="text-[var(--text-muted)]">{user.email}</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {isAdminUser && user.id !== currentUser?.id ? (
                      <>
                        <select
                          value={user.role}
                          onChange={(e) =>
                            void changeUserRole(user.id, e.target.value as UserRole)
                          }
                          className="rounded-lg border px-2.5 py-1.5 text-xs outline-none"
                          style={{
                            backgroundColor: "var(--bg-surface)",
                            borderColor: "var(--border-subtle)",
                          }}
                        >
                          <option value="player">Jogador (player)</option>
                          <option value="gm">Mestre (gm)</option>
                          <option value="admin">Administrador (admin)</option>
                        </select>

                        <button
                          onClick={() =>
                            void setUserStatus(
                              user.id,
                              user.status === "revoked" ? "active" : "revoked"
                            )
                          }
                          className={`rounded-lg border px-3 py-1.5 font-medium ${
                            user.status === "revoked"
                              ? "border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10"
                              : "border-rose-500/40 text-rose-400 hover:bg-rose-500/10"
                          }`}
                        >
                          {user.status === "revoked" ? "Reativar" : "Revogar"}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setDeleteUserError(null);
                            setPendingDeleteUser(user);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 font-medium text-rose-400 transition hover:bg-rose-500/20"
                          title={`Excluir usuário ${user.display_name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Excluir
                        </button>
                      </>
                    ) : (
                      <span className="rounded border px-2.5 py-1 uppercase text-amber-400" style={{ borderColor: "var(--border-subtle)" }}>
                        {user.role}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Aba Importar Obsidian (exclusiva de Administradores) */}
      {activeTab === "import" && isAdminUser && (
        <ObsidianImportPanel embedded />
      )}

      {/* Aba Auditoria */}
      {activeTab === "audit" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-[var(--text-muted)]">
              {auditFilter === "all"
                ? `Exibindo ${filteredAuditLogs.length} de ${auditLogsTotalCount} registros`
                : `Exibindo ${filteredAuditLogs.length} registros filtrados (${auditLogs.length} de ${auditLogsTotalCount} carregados)`}
            </span>
            <select
              value={auditFilter}
              onChange={(e) =>
                setAuditFilter(e.target.value as AuditEntityType | "all")
              }
              className="rounded-lg border px-2.5 py-1.5 text-xs outline-none"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <option value="all">Todos os eventos</option>
              <option value="page">Páginas</option>
              <option value="map">Mapa</option>
              <option value="pin">Pins</option>
              <option value="user">Membros</option>
              <option value="settings">Configurações</option>
            </select>
          </div>

          <div
            className="overflow-x-auto rounded-2xl border"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <table className="w-full text-left text-xs">
              <thead
                className="border-b text-[11px] uppercase text-[var(--text-muted)]"
                style={{
                  backgroundColor: "var(--bg-elevated)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <tr>
                  <th className="px-4 py-2.5">Quando</th>
                  <th className="px-4 py-2.5">Responsável</th>
                  <th className="px-4 py-2.5">Ação</th>
                  <th className="px-4 py-2.5">Detalhes</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
                {filteredAuditLogs.map((log) => {
                  const actor = log.actor_id ? profilesById.get(log.actor_id) : null;
                  const metaTitle =
                    typeof log.metadata?.title === "string"
                      ? log.metadata.title
                      : null;
                  const linkedPage =
                    log.entity_type === "page"
                      ? (log.entity_id ? pagesById.get(log.entity_id) : undefined) ??
                        (metaTitle
                          ? pagesByLowerTitle.get(metaTitle.toLowerCase())
                          : undefined)
                      : undefined;
                  const isInTrash =
                    log.entity_type === "page" &&
                    !linkedPage &&
                    Boolean(log.entity_id && deletedPagesById.has(log.entity_id));
                  const isMapEntity =
                    log.entity_type === "pin" || log.entity_type === "map";
                  const showHistoryLink =
                    Boolean(linkedPage) &&
                    (log.action === "page.updated" ||
                      log.action === "page.reverted");

                  return (
                    <tr key={log.id} className="hover:bg-[var(--bg-hover)]/40">
                      <td className="whitespace-nowrap px-4 py-2.5 text-[var(--text-muted)]">
                        {formatDateTime(log.created_at)}
                      </td>
                      <td className="px-4 py-2.5 font-medium">
                        {actor ? (
                          <Link
                            href={`/profile/${actor.id}`}
                            className="hover:text-amber-400 hover:underline"
                          >
                            {actor.display_name}
                          </Link>
                        ) : (
                          "Sistema"
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        <span className="rounded bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-400">
                          {ACTION_LABELS[log.action] ?? log.action}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-[var(--text-secondary)]">
                        <div className="flex flex-wrap items-center gap-2">
                          {linkedPage ? (
                            <>
                              <Link
                                href={`/wiki/${linkedPage.slug}`}
                                className="inline-flex items-center gap-1 font-semibold text-amber-400 hover:text-amber-300 hover:underline"
                                title={`Abrir página "${linkedPage.title}"`}
                              >
                                <span>{formatMetadata(log.metadata)}</span>
                                <ExternalLink className="h-3 w-3 shrink-0 opacity-75" />
                              </Link>
                              {showHistoryLink && (
                                <Link
                                  href={`/wiki/${linkedPage.slug}/history`}
                                  className="rounded border px-1.5 py-0.5 text-[10px] text-[var(--text-muted)] transition hover:border-amber-500/40 hover:text-amber-400"
                                  style={{ borderColor: "var(--border-subtle)" }}
                                  title="Ver histórico de revisões"
                                >
                                  Histórico
                                </Link>
                              )}
                            </>
                          ) : isMapEntity ? (
                            <Link
                              href="/map"
                              className="inline-flex items-center gap-1 text-amber-400 hover:text-amber-300 hover:underline"
                              title="Abrir no Mapa"
                            >
                              <span>{formatMetadata(log.metadata)}</span>
                              <ExternalLink className="h-3 w-3 shrink-0 opacity-75" />
                            </Link>
                          ) : (
                            <>
                              <span>{formatMetadata(log.metadata)}</span>
                              {isInTrash && (
                                <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] text-rose-400">
                                  na lixeira
                                </span>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {auditLogs.length < auditLogsTotalCount && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                disabled={loadingMoreLogs}
                onClick={async () => {
                  setLoadingMoreLogs(true);
                  try {
                    await loadMoreAuditLogs();
                  } finally {
                    setLoadingMoreLogs(false);
                  }
                }}
                className="inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-xs font-medium text-[var(--text-secondary)] transition hover:border-amber-500/50 hover:bg-[var(--bg-hover)] hover:text-amber-400 disabled:opacity-50"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                {loadingMoreLogs
                  ? "Carregando..."
                  : `Carregar mais registros (${
                      auditLogsTotalCount - auditLogs.length
                    } restantes)`}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Aba Lixeira */}
      {activeTab === "trash" && (
        <div className="grid gap-6 md:grid-cols-2">
          <div
            className="rounded-2xl border p-5"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <h2 className="font-display mb-3 text-base font-bold">
              Páginas Excluídas ({deletedPages.length})
            </h2>
            {deletedPages.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">
                Nenhuma página na lixeira.
              </p>
            ) : (
              <div className="space-y-2">
                {deletedPages.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-lg border p-3 text-xs"
                    style={{ borderColor: "var(--border-subtle)" }}
                  >
                    <div>
                      <div className="font-semibold">{p.title}</div>
                      <div className="text-[var(--text-muted)]">
                        Excluída em {formatDateTime(p.deleted_at)}
                      </div>
                    </div>
                    <button
                      onClick={() => void restorePage(p.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-500"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Restaurar
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div
            className="rounded-2xl border p-5"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <h2 className="font-display mb-3 text-base font-bold">
              Pins Excluídos ({deletedPins.length})
            </h2>
            {deletedPins.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">
                Nenhum pin na lixeira.
              </p>
            ) : (
              <div className="space-y-2">
                {deletedPins.map((pin) => (
                  <div
                    key={pin.id}
                    className="flex items-center justify-between rounded-lg border p-3 text-xs"
                    style={{ borderColor: "var(--border-subtle)" }}
                  >
                    <div>
                      <div className="font-semibold">{pin.label}</div>
                      <div className="text-[var(--text-muted)]">
                        Excluído em {formatDateTime(pin.deleted_at)}
                      </div>
                    </div>
                    <button
                      onClick={() => void restorePin(pin.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-500"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Restaurar
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Aba Configurações White-Label */}
      {activeTab === "settings" && canSettings && (
        <form
          onSubmit={handleSaveSettings}
          className="max-w-xl space-y-4 rounded-2xl border p-5"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <h2 className="font-display text-base font-bold">
            Identidade do Mundo (White-Label)
          </h2>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-muted)]">
              Nome do Mundo / Wiki
            </label>
            <input
              required
              value={worldName}
              onChange={(e) => setWorldName(e.target.value)}
              className="w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-amber-500"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-subtle)",
              }}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-muted)]">
              Descrição
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-amber-500"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-subtle)",
              }}
            />
          </div>

          {/* Ícone do Site (Favicon / Aba do Navegador) */}
          <div className="space-y-2.5 border-t pt-4" style={{ borderColor: "var(--border-subtle)" }}>
            <label className="block text-xs font-medium text-[var(--text-muted)]">
              Ícone do Site (Favicon da aba do navegador)
            </label>

            {/* Pré-visualização da aba */}
            <div className="flex items-center gap-3">
              <div
                className="inline-flex max-w-[260px] items-center gap-2 rounded-t-lg border border-b-0 px-3 py-1.5 text-xs shadow-sm"
                style={{
                  backgroundColor: "var(--bg-elevated)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                {logoUrl.trim() ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={logoUrl.trim()}
                    alt="Prévia do ícone"
                    className="h-4 w-4 shrink-0 rounded-sm object-contain"
                  />
                ) : (
                  <Globe className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                )}
                <span className="truncate font-medium">
                  {worldName.trim() || "Codex"}
                </span>
                <X className="h-3 w-3 shrink-0 text-[var(--text-muted)] opacity-60" />
              </div>

              {logoUrl.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    setLogoUrl("");
                    setSettingsSaved(false);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium text-rose-400 transition hover:bg-rose-500/10"
                  style={{ borderColor: "rgba(244, 63, 94, 0.35)" }}
                >
                  <Trash2 className="h-3 w-3" />
                  Remover
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={logoUrl}
                onChange={(e) => {
                  setLogoUrl(e.target.value);
                  setSettingsSaved(false);
                  setLogoError(null);
                }}
                placeholder="Cole a URL de um ícone (PNG, WebP, SVG ou ICO)..."
                className="min-w-0 flex-1 rounded-lg border px-3 py-2 text-xs outline-none focus:border-amber-500"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-subtle)",
                }}
              />
              <input
                ref={logoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml,image/x-icon"
                onChange={(e) => void handleLogoUpload(e)}
                className="hidden"
              />
              <button
                type="button"
                disabled={processingLogo}
                onClick={() => logoInputRef.current?.click()}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium text-[var(--text-secondary)] transition hover:border-amber-500/50 hover:bg-[var(--bg-hover)] hover:text-amber-400 disabled:opacity-50"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                <Upload className="h-3.5 w-3.5 text-amber-500" />
                {processingLogo ? "Otimizando..." : "Enviar imagem"}
              </button>
            </div>

            <p className="text-[11px] text-[var(--text-muted)]">
              Imagens enviadas são reduzidas automaticamente para 128px em WebP super leve.
            </p>
            {logoError && (
              <p className="text-xs text-rose-400">{logoError}</p>
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={savingSettings}
              className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-500 disabled:opacity-50"
            >
              {savingSettings ? "Salvando..." : "Salvar Configurações"}
            </button>
            {settingsSaved && (
              <span className="text-xs text-emerald-400">
                Configurações atualizadas!
              </span>
            )}
          </div>
        </form>
      )}
      {/* Modal de confirmação de exclusão de usuário */}
      {pendingDeleteUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => {
            if (!deletingUser) setPendingDeleteUser(null);
          }}
        >
          <div
            className="w-full max-w-md space-y-4 rounded-2xl border p-5 shadow-2xl"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-bold text-rose-400">
                  Excluir usuário
                </h3>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  Tem certeza que deseja excluir{" "}
                  <strong className="text-[var(--text-primary)]">
                    {pendingDeleteUser.display_name}
                  </strong>{" "}
                  ({pendingDeleteUser.email})?
                </p>
              </div>
              <button
                type="button"
                disabled={deletingUser}
                onClick={() => setPendingDeleteUser(null)}
                className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)]"
                aria-label="Fechar"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 text-xs text-amber-200">
              Todas as páginas, revisões e pins criados por este usuário serão{" "}
              <strong>preservados</strong>. A conta e o e-mail serão liberados
              para um novo cadastro.
            </div>

            {deleteUserError && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-300">
                {deleteUserError}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={deletingUser}
                onClick={() => setPendingDeleteUser(null)}
                className="rounded-lg border px-3.5 py-2 text-xs font-medium hover:bg-[var(--bg-hover)] disabled:opacity-50"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={deletingUser}
                onClick={() => void handleConfirmDeleteUser()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {deletingUser ? "Excluindo..." : "Confirmar exclusão"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-sm text-[var(--text-muted)]">
          Carregando painel...
        </div>
      }
    >
      <AdminContent />
    </Suspense>
  );
}
