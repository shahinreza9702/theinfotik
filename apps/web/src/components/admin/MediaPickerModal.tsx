"use client";

import * as React from "react";
import { Check, ImagePlus, Loader2, Search, UploadCloud } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, ErrorState } from "@/components/admin/States";
import { PaginationControls } from "@/components/admin/StatusBadge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  apiFetch,
  ApiMeta,
  errorMessage,
  formatBytes,
  MediaItem,
  MediaStatus,
  uploadMediaWithProgress,
  validationErrors,
} from "@/lib/api";
import { IMAGE_ACCEPT, mimeLabel, validateImageFile } from "@/lib/media";

interface MediaPickerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (media: MediaItem) => void;
  selectedId?: string | null;
  title?: string;
  description?: string;
}

export function MediaPickerModal({
  open,
  onOpenChange,
  onSelect,
  selectedId,
  title = "Choose an image",
  description = "Pick an image from the media library or upload a new one.",
}: MediaPickerModalProps) {
  const [status, setStatus] = React.useState<MediaStatus | null>(null);
  const [items, setItems] = React.useState<MediaItem[]>([]);
  const [meta, setMeta] = React.useState<ApiMeta | undefined>();
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState("");
  const [query, setQuery] = React.useState("");
  const [debouncedQuery, setDebouncedQuery] = React.useState("");
  const [mimeType, setMimeType] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [reloadKey, setReloadKey] = React.useState(0);
  const [selected, setSelected] = React.useState<MediaItem | null>(null);
  const [uploading, setUploading] = React.useState(false);
  const [progress, setProgress] = React.useState(0);
  const [uploadError, setUploadError] = React.useState("");
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (!open) return;
    let active = true;
    apiFetch<MediaStatus>("/media/status")
      .then((payload) => {
        if (active) setStatus(payload.data);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [open]);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  React.useEffect(() => {
    if (!open) return;
    let active = true;
    const timer = window.setTimeout(() => {
      setLoading(true);
      setError("");
    }, 0);
    const params = new URLSearchParams({ page: String(page), limit: "12" });
    if (debouncedQuery) params.set("q", debouncedQuery);
    if (mimeType) params.set("mimeType", mimeType);
    apiFetch<MediaItem[]>(`/media?${params.toString()}`)
      .then((payload) => {
        if (!active) return;
        setItems(payload.data);
        setMeta(payload.meta);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(errorMessage(err, "Could not load the media library."));
        setLoading(false);
      });
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [open, page, debouncedQuery, mimeType, reloadKey]);

  function close() {
    setSelected(null);
    setUploadError("");
    setProgress(0);
    onOpenChange(false);
  }

  function handleOpenChange(next: boolean) {
    if (!next) {
      close();
    } else {
      onOpenChange(true);
    }
  }

  function pick(media: MediaItem) {
    onSelect(media);
    close();
  }

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setUploadError("");
    const validation = validateImageFile(file, status);
    if (validation) {
      setUploadError(validation);
      return;
    }
    setUploading(true);
    setProgress(0);
    try {
      const created = await uploadMediaWithProgress(file, "", setProgress);
      toast.success("Image uploaded");
      setUploading(false);
      pick(created);
    } catch (err) {
      const fieldErrors = validationErrors(err);
      const message =
        Object.values(fieldErrors)[0] ??
        errorMessage(err, "Upload failed. Please try again.");
      setUploadError(message);
      toast.error(message);
      setUploading(false);
    }
  }

  const activeSelection = selected ?? items.find((item) => item.id === selectedId) ?? null;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap items-center gap-2 border-b border-border bg-muted/20 px-5 py-3 sm:px-6">
          <div className="relative min-w-[180px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by filename, alt text or uploader"
              className="pl-9"
              aria-label="Search media"
            />
          </div>
          <Select
            value={mimeType}
            onChange={(event) => {
              setMimeType(event.target.value);
              setPage(1);
            }}
            aria-label="Filter by image type"
            className="w-[140px]"
          >
            <option value="">All types</option>
            <option value="image/jpeg">JPEG</option>
            <option value="image/png">PNG</option>
            <option value="image/webp">WebP</option>
            <option value="image/gif">GIF</option>
          </Select>
          <input
            ref={fileInputRef}
            type="file"
            accept={IMAGE_ACCEPT}
            className="hidden"
            onChange={handleFileChange}
          />
          <Button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="shrink-0"
          >
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />}
            {uploading ? "Uploading…" : "Upload new"}
          </Button>
        </div>

        {uploading ? (
          <div className="border-b border-border px-5 py-3 sm:px-6" role="status" aria-live="polite">
            <div className="mb-1.5 flex items-center justify-between text-xs font-medium">
              <span>Uploading image…</span>
              <span>{progress}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all duration-200"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        ) : null}

        {uploadError ? (
          <div className="px-5 pt-4 sm:px-6">
            <Alert variant="destructive">
              <ImagePlus />
              <AlertDescription>{uploadError}</AlertDescription>
            </Alert>
          </div>
        ) : null}

        <div className="min-h-[240px] flex-1 overflow-y-auto p-5 admin-scrollbar sm:p-6">
          {loading ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {Array.from({ length: 8 }).map((_, index) => (
                <div key={index} className="space-y-2">
                  <Skeleton className="aspect-[4/3] w-full rounded-lg" />
                  <Skeleton className="h-3 w-3/4" />
                  <Skeleton className="h-2.5 w-1/2" />
                </div>
              ))}
            </div>
          ) : error ? (
            <ErrorState message={error} onRetry={() => setReloadKey((key) => key + 1)} />
          ) : items.length === 0 ? (
            <EmptyState
              icon={ImagePlus}
              title={debouncedQuery || mimeType ? "No matching images" : "No images yet"}
              description={
                debouncedQuery || mimeType
                  ? "Try a different search term or image type filter."
                  : "Upload your first image to start building the media library."
              }
              action={
                <Button type="button" onClick={() => fileInputRef.current?.click()} disabled={uploading}>
                  <UploadCloud className="h-4 w-4" />
                  Upload image
                </Button>
              }
            />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                {items.map((item) => {
                  const isSelected = activeSelection?.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelected(item)}
                      onDoubleClick={() => pick(item)}
                      className={`group relative overflow-hidden rounded-xl border text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                        isSelected
                          ? "border-primary ring-2 ring-primary/50"
                          : "border-border hover:border-primary/40 hover:shadow-md"
                      }`}
                      aria-pressed={isSelected}
                    >
                      <div className="aspect-[4/3] overflow-hidden bg-muted">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.url}
                          alt={item.altText || item.fileName}
                          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                          loading="lazy"
                        />
                      </div>
                      {isSelected ? (
                        <span className="absolute right-2 top-2 grid h-6 w-6 place-items-center rounded-full bg-primary text-primary-foreground shadow">
                          <Check className="h-3.5 w-3.5" />
                        </span>
                      ) : null}
                      <div className="space-y-1 p-2.5">
                        <p className="truncate text-xs font-semibold text-foreground" title={item.fileName}>
                          {item.fileName}
                        </p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {mimeLabel(item.mimeType)} · {formatBytes(item.size)}
                          {item.width && item.height ? ` · ${item.width}×${item.height}` : ""}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
              <PaginationControls meta={meta} onPageChange={setPage} disabled={loading} />
            </>
          )}
        </div>

        <DialogFooter className="items-center sm:justify-between">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            {status ? (
              <Badge variant="outline" className="font-medium">
                {status.imgbbConfigured ? "ImgBB hosting" : "Local storage"}
              </Badge>
            ) : null}
            <span className="hidden sm:inline">
              {activeSelection
                ? `${activeSelection.fileName}${activeSelection.width && activeSelection.height ? ` · ${activeSelection.width}×${activeSelection.height}` : ""}`
                : "Select an image to continue"}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" onClick={close} disabled={uploading}>
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => activeSelection && pick(activeSelection)}
              disabled={!activeSelection || uploading}
            >
              Use selected image
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
