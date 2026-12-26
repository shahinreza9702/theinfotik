"use client";

import { useParams } from "next/navigation";
import { TagForm } from "@/components/admin/TagForm";

export default function AdminTagEditPage() {
  const params = useParams<{ id: string | string[] }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;

  if (!id) {
    return (
      <div className="rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">
        Tag not found.
      </div>
    );
  }

  return <TagForm mode="edit" tagId={id} />;
}
