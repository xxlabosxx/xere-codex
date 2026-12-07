"use client";

import React from "react";
import Link from "next/link";
import { Clock, LogOut } from "lucide-react";
import { useWiki } from "@/components/providers/WikiProvider";

export default function PendingPage() {
  const { currentUser, signOut } = useWiki();

  return (
    <div className="flex min-h-[calc(100vh-3rem)] items-center justify-center p-4">
      <div
        className="w-full max-w-md rounded-2xl border p-6 text-center shadow-2xl"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <Clock className="mx-auto mb-3 h-10 w-10 text-amber-500" />
        <h1 className="font-display text-xl font-bold">
          Solicitação Enviada!
        </h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          {currentUser
            ? `${currentUser.display_name}, sua conta está aguardando aprovação de um Mestre ou Administrador.`
            : "Sua conta está aguardando aprovação de um Mestre ou Administrador."}
        </p>
        <div className="mt-5 flex justify-center gap-2">
          <Link
            href="/"
            className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-500"
          >
            Verificar Acesso
          </Link>
          {currentUser && (
            <button
              onClick={() => void signOut()}
              className="inline-flex items-center gap-1.5 rounded-lg border px-4 py-2 text-xs hover:bg-[var(--bg-hover)]"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <LogOut className="h-3.5 w-3.5" />
              Sair
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
