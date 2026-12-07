import type { Metadata } from "next";
import "./globals.css";
import { WikiProvider } from "@/components/providers/WikiProvider";
import { AppShell } from "@/components/layout/AppShell";

export const metadata: Metadata = {
  title: "Wiki RPG Colaborativa",
  description:
    "Plataforma open-source de worldbuilding para mesas de RPG: wiki estilo Fandom, links e grafo estilo Obsidian e mapa interativo.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" data-theme="dark" className="dark" suppressHydrationWarning>
      <body className="antialiased selection:bg-amber-500/30">
        <WikiProvider>
          <AppShell>{children}</AppShell>
        </WikiProvider>
      </body>
    </html>
  );
}
