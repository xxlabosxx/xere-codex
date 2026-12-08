"use client";

import React, { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShieldAlert, UserPlus } from "lucide-react";
import { useWiki } from "@/components/providers/WikiProvider";

export default function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = use(params);
  const router = useRouter();
  const { validateInviteToken, signUpWithInvite } = useWiki();

  const [checking, setChecking] = useState(true);
  const [valid, setValid] = useState(false);
  const [worldName, setWorldName] = useState("");
  const [description, setDescription] = useState("");

  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void validateInviteToken(token).then((res) => {
      setValid(res.valid);
      setWorldName(res.world_name ?? "");
      setDescription(res.description ?? "");
      setChecking(false);
    });
  }, [token, validateInviteToken]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await signUpWithInvite(token, email, password, displayName);
      router.push("/pending");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao enviar solicitação.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-3rem)] items-center justify-center p-4">
      <div
        className="w-full max-w-md rounded-2xl border p-6 shadow-2xl lg:p-8"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        {checking ? (
          <div className="py-8 text-center text-sm text-[var(--text-muted)]">
            Validando convite da mesa...
          </div>
        ) : !valid ? (
          <div className="text-center">
            <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-rose-400" />
            <h1 className="font-display text-xl font-bold">Convite Inválido</h1>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              Este link de convite expirou ou foi regenerado por um Administrador. Peça o link atual ao seu Mestre.
            </p>
            <Link
              href="/login"
              className="mt-5 inline-block rounded-lg border px-4 py-2 text-xs font-medium hover:bg-[var(--bg-hover)]"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              Voltar para Login
            </Link>
          </div>
        ) : (
          <>
            <div className="mb-5 text-center">
              <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/15 text-amber-500">
                <UserPlus className="h-5 w-5" />
              </div>
              <h1 className="font-display text-xl font-bold">
                Convite para {worldName}
              </h1>
              {description && (
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  {description}
                </p>
              )}
            </div>

            {error && (
              <div className="mb-4 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--text-muted)]">
                  Seu Nome / Personagem
                </label>
                <input
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Seu nome ou nome do personagem"
                  className="w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-amber-500"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-subtle)",
                  }}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--text-muted)]">
                  E-mail
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="voce@exemplo.com"
                  className="w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-amber-500"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-subtle)",
                  }}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--text-muted)]">
                  Senha (mínimo 6 caracteres)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-amber-500"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-subtle)",
                  }}
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-500 disabled:opacity-50"
              >
                {submitting ? "Enviando..." : "Solicitar Entrada na Mesa"}
              </button>
            </form>

            <p className="mt-4 text-center text-[11px] text-[var(--text-muted)]">
              Após criar sua conta, um Mestre ou Admin precisará aprovar seu acesso antes de liberar as páginas.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
