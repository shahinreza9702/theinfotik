"use client";

import { useParams } from "next/navigation";
import { ArticleForm } from "@/components/admin/ArticleForm";

export default function AdminArticleEditPage() {
  const params = useParams<{ id: string | string[] }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;

  if (!id) {
    return (
      <div className="rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">
        Article not found.
      </div>
    );
  }

  return <ArticleForm mode="edit" articleId={id} />;
}
