"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { ApiMeta, ArticleStatus, CommentStatus, Role } from "@/lib/api";
import {
  ARTICLE_STATUS_LABELS,
  COMMENT_STATUS_LABELS,
  ROLE_LABELS,
  articleStatusVariant,
  commentStatusVariant,
  roleVariant,
} from "@/lib/admin";

export function ArticleStatusBadge({ status }: { status: ArticleStatus }) {
  return <Badge variant={articleStatusVariant(status)}>{ARTICLE_STATUS_LABELS[status] ?? status}</Badge>;
}

export function CommentStatusBadge({ status }: { status: CommentStatus }) {
  return <Badge variant={commentStatusVariant(status)}>{COMMENT_STATUS_LABELS[status] ?? status}</Badge>;
}

export function RoleBadge({ role }: { role: Role }) {
  return <Badge variant={roleVariant(role)}>{ROLE_LABELS[role] ?? role}</Badge>;
}

export function PaginationControls({
  meta,
  onPageChange,
  disabled = false,
}: {
  meta?: ApiMeta | null;
  onPageChange: (page: number) => void;
  disabled?: boolean;
}) {
  const total = Number(meta?.total ?? 0);
  const page = Number(meta?.page ?? 1);
  const limit = Number(meta?.limit ?? 10);
  const totalPages = Math.max(1, Number(meta?.totalPages ?? Math.ceil(total / Math.max(limit, 1))));

  if (!meta || total === 0) return null;

  const start = (page - 1) * limit + 1;
  const end = Math.min(total, page * limit);

  return (
    <div className="mt-4 flex flex-col items-center justify-between gap-3 sm:flex-row">
      <p className="text-xs text-muted-foreground">
        Showing <span className="font-semibold text-foreground">{start}</span>–
        <span className="font-semibold text-foreground">{end}</span> of{" "}
        <span className="font-semibold text-foreground">{total}</span>
      </p>
      <div className="flex items-center gap-1.5">
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPageChange(page - 1)}
          disabled={disabled || page <= 1}
          aria-label="Previous page"
        >
          <ChevronLeft className="h-4 w-4" />
          <span className="hidden sm:inline">Previous</span>
        </Button>
        <span className="px-2 text-xs font-medium text-muted-foreground">
          Page {page} of {totalPages}
        </span>
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPageChange(page + 1)}
          disabled={disabled || page >= totalPages}
          aria-label="Next page"
        >
          <span className="hidden sm:inline">Next</span>
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

export function TableSkeleton({ rows = 6, columns = 4 }: { rows?: number; columns?: number }) {
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="h-11 border-b border-border bg-muted/40" />
      <div className="divide-y divide-border">
        {Array.from({ length: rows }).map((_, rowIndex) => (
          <div key={rowIndex} className="flex items-center gap-4 px-4 py-3.5">
            {Array.from({ length: columns }).map((__, colIndex) => (
              <div
                key={colIndex}
                className="h-4 animate-pulse rounded bg-muted"
                style={{ width: colIndex === 0 ? "32%" : `${Math.max(12, 56 / columns)}%` }}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
