"use client";

import { useParams } from "next/navigation";
import { CategoryForm } from "@/components/admin/CategoryForm";

export default function AdminCategoryEditPage() {
  const params = useParams<{ id: string | string[] }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;

  if (!id) {
    return (
      <div className="rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">
        Category not found.
      </div>
    );
  }

  return <CategoryForm mode="edit" categoryId={id} />;
}
