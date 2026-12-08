import type { Metadata } from "next";
import "./globals.css";
import { WikiProvider } from "@/components/providers/WikiProvider";
import { AppShell } from "@/components/layout/AppShell";

export const metadata: Metadata = {
  title: "Codex de X'ere",
  openGraph: {
    title: "Codex de X'ere",
  },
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
