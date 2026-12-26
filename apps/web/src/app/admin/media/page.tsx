"use client";

import * as React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  CloudOff,
  Copy,
  Eye,
  Image as ImageIcon,
  Images,
  Loader2,
  Pencil,
  RefreshCw,
  Search,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { toast } from "sonner";
import { useAdminUser } from "@/components/admin/admin-context";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { PageHeader } from "@/components/admin/PageHeader";
import { EmptyState, ErrorState } from "@/components/admin/States";
import { PaginationControls } from "@/components/admin/StatusBadge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  apiFetch,
  type ApiMeta,
  errorMessage,
  formatBytes,
  formatDateTime,
  uploadMediaWithProgress,
  type MediaItem,
  type MediaStatus,
  validationErrors,
} from "@/lib/api";
import { IMAGE_ACCEPT, mimeLabel, validateImageFile } from "@/lib/media";

const PAGE_SIZE = 12;

function dimensionLabel(item: MediaItem): string {
  return item.width && item.height ? `${item.width}×${item.height}` : "Unknown dimensions";
}

async function copyText(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // Fall through to legacy fallback.
  }
  try {
    const textarea = document.createElement("textarea");
    textarea.value = value;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export default function AdminMediaPage() {
  const user = useAdminUser();
  const canDelete = ["SUPER_ADMIN", "ADMIN", "EDITOR"].includes(user.role);
  const isStaff = ["SUPER_ADMIN", "ADMIN", "EDITOR"].includes(user.role);

  const [status, setStatus] = React.useState<MediaStatus | null>(null);
  const [statusError, setStatusError] = React.useState(false);

  const [items, setItems] = React.useState<MediaItem[]>([]);
  const [meta, setMeta] = React.useState<ApiMeta | undefined>();
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [reloadKey, setReloadKey] = React.useState(0);

  const [query, setQuery] = React.useState("");
  const [debouncedQuery, setDebouncedQuery] = React.useState("");
  const [mimeType, setMimeType] = React.useState("");
  const [page, setPage] = React.useState(1);

  const [uploading, setUploading] = React.useState(false);
  const [progress, setProgress] = React.useState(0);
  const [uploadError, setUploadError] = React.useState("");
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const [preview, setPreview] = React.useState<MediaItem | null>(null);
  const [altTarget, setAltTarget] = React.useState<MediaItem | null>(null);
  const [altValue, setAltValue] = React.useState("");
  const [savingAlt, setSavingAlt] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState<MediaItem | null>(null);

  React.useEffect(() => {
    let active = true;
    apiFetch<MediaStatus>("/media/status")
      .then((payload) => {
        if (!active) return;
        setStatus(payload.data);
        setStatusError(false);
      })
      .catch(() => {
        if (!active) return;
        setStatusError(true);
      });
    return () => {
      active = false;
    };
  }, []);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  React.useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
    if (debouncedQuery) params.set("q", debouncedQuery);
    if (mimeType) params.set("mimeType", mimeType);
    apiFetch<MediaItem[]>(`/media?${params.toString()}`)
      .then((payload) => {
        if (!active) return;
        setItems(payload.data);
        setMeta(payload.meta);
        setError("");
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(errorMessage(err, "Could not load the media library."));
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [page, debouncedQuery, mimeType, reloadKey]);

  function reload() {
    setLoading(true);
    setError("");
    setReloadKey((key) => key + 1);
  }

  function updateQuery(value: string) {
    setQuery(value);
    setLoading(true);
  }

  function updateMime(value: string) {
    setMimeType(value);
    setPage(1);
    setLoading(true);
  }

  async function handleFile(file: File) {
    if (uploading) return;
    const validation = validateImageFile(file, status);
    if (validation) {
      setUploadError(validation);
      toast.error(validation);
      return;
    }
    setUploadError("");
    setUploading(true);
    setProgress(0);
    try {
      const created = await uploadMediaWithProgress(file, "", setProgress);
      setUploading(false);
      toast.success(`"${created.fileName}" uploaded.`);
      setPage(1);
      setLoading(true);
      setReloadKey((key) => key + 1);
    } catch (err) {
      const fieldErrors = validationErrors(err);
      const message = Object.values(fieldErrors)[0] ?? errorMessage(err, "Upload failed. Please try again.");
      setUploading(false);
      setUploadError(message);
      toast.error(message);
    }
  }

  function onFileInputChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) void handleFile(file);
  }

  async function copyUrl(item: MediaItem) {
    const ok = await copyText(item.url);
    if (ok) toast.success("Image URL copied to clipboard.");
    else toast.error("Could not copy the URL. Copy it from the preview dialog instead.");
  }

  function openAltEditor(item: MediaItem) {
    setAltTarget(item);
    setAltValue(item.altText ?? "");
  }

  async function saveAlt() {
    if (!altTarget || savingAlt) return;
    setSavingAlt(true);
    try {
      const payload = await apiFetch<MediaItem>(`/media/${encodeURIComponent(altTarget.id)}`, {
        method: "PATCH",
        body: { altText: altValue.trim() ? altValue.trim() : null },
      });
      const updated = payload.data;
      setItems((previous) => previous.map((item) => (item.id === updated.id ? { ...item, ...updated } : item)));
      setPreview((previous) => (previous && previous.id === updated.id ? { ...previous, ...updated } : previous));
      setAltTarget(null);
      toast.success("Alt text updated.");
    } catch (err) {
      toast.error(errorMessage(err, "Could not update the alt text."));
    } finally {
      setSavingAlt(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    try {
      await apiFetch(`/media/${encodeURIComponent(deleteTarget.id)}`, { method: "DELETE" });
      toast.success(`"${deleteTarget.fileName}" deleted.`);
      if (preview?.id === deleteTarget.id) setPreview(null);
      if (items.length === 1 && page > 1) {
        setPage(page - 1);
      } else {
        setReloadKey((key) => key + 1);
      }
    } catch (err) {
      toast.error(errorMessage(err, "Could not delete the image."));
      throw err;
    }
  }

  const hasFilters = Boolean(debouncedQuery) || Boolean(mimeType);
  const imgbbEnabled = status?.imgbbConfigured === true;

  return (
    <div>
      <PageHeader
        title="Media library"
        description="Upload, preview and organize images used in articles, covers and category artwork."
        actions={
          <>
            <input
              ref={fileInputRef}
              type="file"
              accept={IMAGE_ACCEPT}
              className="hidden"
              onChange={onFileInputChange}
            />
            <Button onClick={() => fileInputRef.current?.click()} disabled={uploading}>
              {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />}
              {uploading ? "Uploading…" : "Upload image"}
            </Button>
          </>
        }
      />

      <div className="mb-4 space-y-3">
        {statusError ? (
          <Alert variant="warning">
            <AlertTriangle />
            <div>
              <AlertTitle>Storage provider status unavailable</AlertTitle>
              <AlertDescription>
                We could not check where uploads are stored. Uploads still work, but provider limits
                may not be shown before uploading.
              </AlertDescription>
            </div>
          </Alert>
        ) : status && !imgbbEnabled ? (
          <Alert variant="warning">
            <CloudOff />
            <div>
              <AlertTitle>ImgBB is not configured — using local storage</AlertTitle>
              <AlertDescription>
                Uploaded images are saved to the API server&apos;s local <code className="rounded bg-muted px-1 py-0.5 text-[11px]">uploads</code>{" "}
                directory and served from <code className="rounded bg-muted px-1 py-0.5 text-[11px]">/uploads</code>.
                To enable ImgBB hosting, set <code className="rounded bg-muted px-1 py-0.5 text-[11px]">IMGBB_API_KEY</code>{" "}
                in the API environment (never in the browser) and restart the API server.
              </AlertDescription>
            </div>
          </Alert>
        ) : status && imgbbEnabled ? (
          <Alert variant="success">
            <CheckCircle2 />
            <div>
              <AlertTitle>ImgBB hosting is active</AlertTitle>
              <AlertDescription>
                New uploads are stored on ImgBB and served from i.ibb.co. Up to{" "}
                {formatBytes(status.maxUploadBytes)} per image. Accepted formats: JPEG, PNG, WebP and GIF.
              </AlertDescription>
            </div>
          </Alert>
        ) : null}

        {uploading ? (
          <div className="rounded-xl border border-border bg-card px-4 py-3 shadow-sm" role="status" aria-live="polite">
            <div className="mb-1.5 flex items-center justify-between text-xs font-medium">
              <span className="inline-flex items-center gap-2 text-foreground">
                <UploadCloud className="h-3.5 w-3.5 text-primary" />
                Uploading image…
              </span>
              <span className="tabular-nums text-muted-foreground">{progress}%</span>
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
          <Alert variant="destructive">
            <AlertTriangle />
            <div className="flex-1">
              <AlertTitle>Upload failed</AlertTitle>
              <AlertDescription>{uploadError}</AlertDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setUploadError("")}>
              Dismiss
            </Button>
          </Alert>
        ) : null}
      </div>

      <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-border bg-card p-3 shadow-sm sm:flex-row sm:items-center">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => updateQuery(event.target.value)}
            placeholder="Search by filename, alt text or uploader"
            className="pl-9"
            aria-label="Search media"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={mimeType}
            onChange={(event) => updateMime(event.target.value)}
            aria-label="Filter by image type"
            className="min-w-[140px]"
          >
            <option value="">All image types</option>
            <option value="image/jpeg">JPEG</option>
            <option value="image/png">PNG</option>
            <option value="image/webp">WebP</option>
            <option value="image/gif">GIF</option>
          </Select>
          <Button variant="outline" onClick={reload} disabled={loading || uploading}>
            <RefreshCw className={loading ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
            Refresh
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, index) => (
            <div key={index} className="overflow-hidden rounded-2xl border border-border bg-card">
              <Skeleton className="aspect-[4/3] w-full rounded-none" />
              <div className="space-y-2 p-4">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
                <Skeleton className="h-3 w-2/3" />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <ErrorState title="Media library unavailable" message={error} onRetry={reload} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={hasFilters ? Images : ImageIcon}
          title={hasFilters ? "No matching images" : "No images uploaded yet"}
          description={
            hasFilters
              ? "Try a different search term or clear the image type filter."
              : "Upload your first image to use it in articles, covers and category artwork."
          }
          action={
            hasFilters ? (
              <Button
                variant="outline"
                onClick={() => {
                  setQuery("");
                  setMimeType("");
                  setPage(1);
                  setLoading(true);
                }}
              >
                Clear filters
              </Button>
            ) : (
              <Button onClick={() => fileInputRef.current?.click()} disabled={uploading}>
                <UploadCloud className="h-4 w-4" />
                Upload image
              </Button>
            )
          }
        />
      ) : (
        <>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {items.map((item) => {
              const canEdit = isStaff || item.uploader?.id === user.id;
              return (
                <article
                  key={item.id}
                  className="group overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md"
                >
                  <button
                    type="button"
                    onClick={() => setPreview(item)}
                    className="relative block aspect-[4/3] w-full overflow-hidden bg-muted text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                    aria-label={`Preview ${item.fileName}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.url}
                      alt={item.altText || item.fileName}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                    />
                    <span className="absolute left-2.5 top-2.5 rounded-md bg-background/90 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-foreground shadow-sm backdrop-blur">
                      {mimeLabel(item.mimeType)}
                    </span>
                    <span className="absolute right-2.5 top-2.5 grid h-7 w-7 place-items-center rounded-full bg-background/90 text-foreground opacity-0 shadow-sm transition-opacity group-hover:opacity-100">
                      <Eye className="h-3.5 w-3.5" />
                    </span>
                  </button>
                  <div className="space-y-2.5 p-3.5">
                    <div>
                      <p className="truncate text-sm font-semibold text-foreground" title={item.fileName}>
                        {item.fileName}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                        {formatBytes(item.size)} · {dimensionLabel(item)}
                      </p>
                    </div>
                    <p
                      className={
                        item.altText
                          ? "line-clamp-2 min-h-[2rem] text-[11px] leading-4 text-muted-foreground"
                          : "line-clamp-2 min-h-[2rem] text-[11px] italic leading-4 text-amber-600 dark:text-amber-400"
                      }
                    >
                      {item.altText ? `Alt: ${item.altText}` : "No alt text added"}
                    </p>
                    <div className="flex items-center justify-between gap-2 border-t border-border pt-2.5">
                      <p className="min-w-0 truncate text-[11px] text-muted-foreground">
                        {item.uploader?.name ?? "Unknown uploader"}
                      </p>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => void copyUrl(item)}
                          title="Copy image URL"
                          aria-label={`Copy URL for ${item.fileName}`}
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </Button>
                        {canEdit ? (
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => openAltEditor(item)}
                            title="Edit alt text"
                            aria-label={`Edit alt text for ${item.fileName}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                        ) : null}
                        {canDelete ? (
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                            onClick={() => setDeleteTarget(item)}
                            title="Delete image"
                            aria-label={`Delete ${item.fileName}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          <PaginationControls
            meta={meta}
            onPageChange={(next) => {
              setLoading(true);
              setPage(next);
            }}
            disabled={loading}
          />
        </>
      )}

      <Dialog open={Boolean(preview)} onOpenChange={(open) => (!open ? setPreview(null) : undefined)}>
        <DialogContent className="max-w-3xl">
          {preview ? (
            <>
              <DialogHeader>
                <DialogTitle className="truncate pr-8">{preview.fileName}</DialogTitle>
                <DialogDescription>
                  Preview and image details. URL is served from the media library.
                </DialogDescription>
              </DialogHeader>
              <div className="flex-1 overflow-y-auto admin-scrollbar">
                <div className="grid place-items-center bg-muted/40 p-4 sm:p-6">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={preview.url}
                    alt={preview.altText || preview.fileName}
                    className="max-h-[50vh] w-auto max-w-full rounded-lg object-contain shadow-sm"
                  />
                </div>
                <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Alt text</p>
                    <p className="mt-1 text-sm text-foreground">
                      {preview.altText || <span className="italic text-muted-foreground">Not set</span>}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Details</p>
                    <p className="mt-1 text-xs leading-5 text-muted-foreground">
                      {mimeLabel(preview.mimeType)} · {formatBytes(preview.size)} ·{" "}
                      {dimensionLabel(preview)}
                      <br />
                      Uploaded by {preview.uploader?.name ?? "Unknown"} on {formatDateTime(preview.createdAt)}
                    </p>
                  </div>
                  <div className="sm:col-span-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Image URL</p>
                    <div className="mt-1.5 flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2">
                      <code className="min-w-0 flex-1 truncate text-xs text-foreground">{preview.url}</code>
                      <Button variant="outline" size="sm" onClick={() => void copyUrl(preview)}>
                        <Copy className="h-3.5 w-3.5" />
                        Copy
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
              <DialogFooter className="items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  {preview.width && preview.height ? (
                    <Badge variant="secondary">
                      {preview.width} × {preview.height}
                    </Badge>
                  ) : null}
                  {status ? (
                    <Badge variant="outline">{preview.url.includes("i.ibb.co") ? "ImgBB" : "Local storage"}</Badge>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2">
                  {isStaff || preview.uploader?.id === user.id ? (
                    <Button
                      variant="outline"
                      onClick={() => {
                        openAltEditor(preview);
                      }}
                    >
                      <Pencil className="h-4 w-4" />
                      Edit alt text
                    </Button>
                  ) : null}
                  {canDelete ? (
                    <Button
                      variant="destructive"
                      onClick={() => {
                        setDeleteTarget(preview);
                        setPreview(null);
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                      Delete
                    </Button>
                  ) : null}
                  <Button variant="outline" onClick={() => setPreview(null)}>
                    Close
                  </Button>
                </div>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(altTarget)} onOpenChange={(open) => (!open && !savingAlt ? setAltTarget(null) : undefined)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit alt text</DialogTitle>
            <DialogDescription>
              Describe the image for screen readers and search engines. Leave blank if the image is purely decorative.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 p-5 sm:p-6">
            <Label htmlFor="media-alt-input" className="mb-1.5 inline-block">
              Alt text
            </Label>
            <Textarea
              id="media-alt-input"
              rows={3}
              maxLength={250}
              value={altValue}
              onChange={(event) => setAltValue(event.target.value)}
              placeholder="e.g. Journalists working in a newsroom"
              disabled={savingAlt}
            />
            <div className="flex justify-end text-[11px] text-muted-foreground">{altValue.length}/250</div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAltTarget(null)} disabled={savingAlt}>
              Cancel
            </Button>
            <Button onClick={() => void saveAlt()} disabled={savingAlt}>
              {savingAlt ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Save alt text
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={deleteTarget ? `Delete "${deleteTarget.fileName}"?` : "Delete image?"}
        description={
          deleteTarget?.url.includes("/uploads/")
            ? "This permanently removes the image record and deletes the local file. Articles using it will lose the image. This cannot be undone."
            : "This permanently removes the image from the media library. Remote ImgBB files are not deleted from ImgBB, and articles using this image will lose it. This cannot be undone."
        }
        confirmLabel="Delete image"
        onConfirm={confirmDelete}
      />
    </div>
  );
}
