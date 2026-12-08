"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Compass, LogIn, ShieldCheck } from "lucide-react";
import { useWiki } from "@/components/providers/WikiProvider";

export default function LoginPage() {
  const router = useRouter();
  const {
    mode,
    settings,
    currentUser,
    hasAnyProfiles,
    signInWithPassword,
    signInWithOAuth,
    signUpInitialAdmin,
  } = useWiki();

  const [isInitialSetup, setIsInitialSetup] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (currentUser?.status === "active") {
      router.replace("/");
    }
  }, [currentUser, router]);

  useEffect(() => {
    void hasAnyProfiles().then((exists) => setIsInitialSetup(!exists));
  }, [hasAnyProfiles]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (isInitialSetup) {
        await signUpInitialAdmin(email, password, displayName || "Admin Fundador");
      } else {
        await signInWithPassword(email, password);
      }
      router.push("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha na autenticação.");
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
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/15 text-amber-500 ring-1 ring-amber-500/30">
            <Compass className="h-6 w-6" />
          </div>
          <h1 className="font-display text-2xl font-bold">{settings.world_name}</h1>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {isInitialSetup
              ? "Setup Inicial: crie a primeira conta para se tornar Administrador da Wiki."
              : "Acesso privado para membros aprovados da mesa."}
          </p>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {isInitialSetup && (
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-muted)]">
                Seu Nome / Apelido
              </label>
              <input
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Seu nome ou apelido"
                className="w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-amber-500"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-subtle)",
                }}
              />
            </div>
          )}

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
              Senha
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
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
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-amber-500 disabled:opacity-50"
          >
            {isInitialSetup ? (
              <ShieldCheck className="h-4 w-4" />
            ) : (
              <LogIn className="h-4 w-4" />
            )}
            {submitting
              ? "Processando..."
              : isInitialSetup
                ? "Criar Conta Admin Fundadora"
                : "Entrar na Wiki"}
          </button>
        </form>

        {mode === "supabase" && (
          <div className="mt-5 space-y-2 border-t pt-4" style={{ borderColor: "var(--border-subtle)" }}>
            <div className="text-center text-[11px] text-[var(--text-muted)]">
              Ou entre com sua conta
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void signInWithOAuth("discord")}
                className="rounded-lg border px-3 py-2 text-xs font-medium hover:bg-[var(--bg-hover)]"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                Discord
              </button>
              <button
                type="button"
                onClick={() => void signInWithOAuth("google")}
                className="rounded-lg border px-3 py-2 text-xs font-medium hover:bg-[var(--bg-hover)]"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                Google
              </button>
            </div>
          </div>
        )}

        {!isInitialSetup && (
          <p className="mt-5 text-center text-xs text-[var(--text-muted)]">
            Novo na mesa? Solicite o <strong>link de convite</strong> ao Mestre ou Admin para criar sua conta.
          </p>
        )}
      </div>
    </div>
  );
}
