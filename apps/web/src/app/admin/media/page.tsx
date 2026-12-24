"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch, ApiError, MediaItem } from "@/lib/api";

export default function AdminMediaPage() {
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchMedia = useCallback(() => {
    let active = true;
    apiFetch<MediaItem[]>("/media?limit=100")
      .then((payload) => {
        if (!active) return;
        setMedia(payload.data);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : "Failed to load media");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    fetchMedia();
  }, [fetchMedia]);

  if (loading) return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-64 animate-pulse rounded-2xl bg-muted" />)}</div>;
  if (error) return <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6"><h1 className="text-2xl font-bold">Media library</h1><p className="mt-2 text-sm text-destructive">{error}</p></div>;

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Media Library</h1>
          <p className="mt-1 text-sm text-muted-foreground">Uploaded images for articles and categories.</p>
        </div>
      </header>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {media.length === 0 ? (
          <p className="muted">No media uploaded yet.</p>
        ) : (
          media.map((item) => (
            <div key={item.id} className="overflow-hidden rounded-2xl border bg-card shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
              <div className="aspect-[4/3] overflow-hidden bg-muted"><img src={item.url} alt={item.altText || item.fileName} className="h-full w-full object-cover transition hover:scale-105" loading="lazy" /></div>
              <div className="space-y-2 p-4">
                <div className="truncate font-medium">{item.fileName}</div>
                <div className="text-xs text-muted-foreground">{item.mimeType} · {(item.size / 1024).toFixed(1)} KB</div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
