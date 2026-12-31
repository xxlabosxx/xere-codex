"use client";

import React, { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { PageEditor } from "@/components/wiki/PageEditor";

function NewPageContent() {
  const searchParams = useSearchParams();
  const initialTitle = searchParams.get("title") ?? "";
  const folderParam = searchParams.get("folder");
  const initialFolder = folderParam ?? "/";
  return (
    <PageEditor
      initialTitle={initialTitle}
      initialFolder={initialFolder}
      hasExplicitFolder={Boolean(folderParam && folderParam.trim() && folderParam.trim() !== "/")}
    />
  );
}

export default function NewWikiPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-sm text-[var(--text-muted)]">
          Carregando editor...
        </div>
      }
    >
      <NewPageContent />
    </Suspense>
  );
}
