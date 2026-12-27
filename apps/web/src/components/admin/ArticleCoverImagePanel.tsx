"use client";

import * as React from "react";
import {
  Image as ImageIcon,
  ImagePlus,
  Info,
  RefreshCw,
  Star,
  Trash2,
} from "lucide-react";
import { MediaPickerModal } from "@/components/admin/MediaPickerModal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ArticleImageInfo } from "@/lib/article-images";
import type { CoverImage, MediaItem } from "@/lib/api";
import { cn } from "@/lib/utils";

interface ArticleCoverImagePanelProps {
  /** The image currently selected inside the rich text editor (parent-controlled). */
  image: ArticleImageInfo | null;
  /** Media id saved as the article cover, or null when no cover is set. */
  coverImageId: string | null;
  /** Preview details for the saved/selected cover, when available. */
  coverImage: CoverImage | null;
  onAltChange: (alt: string) => void;
  onCaptionChange: (caption: string) => void;
  onCoverChange: (checked: boolean) => void;
  /** Set the article cover directly from the media library or an upload. */
  onCoverSelect: (media: MediaItem) => void;
  /** Clear the article cover without touching editor content. */
  onCoverClear: () => void;
  disabled?: boolean;
}

/**
 * Reusable cover-image panel rendered in the right sidebar of the article
 * editor. It hosts all per-image settings for the image selected in the editor
 * (preview, alt text, caption and the cover-image checkbox) and also lets
 * editors upload or pick a cover image directly from the media library.
 * Only a persisted media-library image can be used as the cover; selecting an
 * editor image never changes the cover by itself.
 */
export function ArticleCoverImagePanel({
  image,
  coverImageId,
  coverImage,
  onAltChange,
  onCaptionChange,
  onCoverChange,
  onCoverSelect,
  onCoverClear,
  disabled = false,
}: ArticleCoverImagePanelProps) {
  const [pickerOpen, setPickerOpen] = React.useState(false);
  const isCover = Boolean(image && image.persisted && coverImageId === image.id);
  const currentCover =
    coverImage && coverImageId && coverImage.id === coverImageId ? coverImage : null;
  const showSeparateCover = Boolean(
    currentCover && (!image || coverImageId !== image.id)
  );

  function openPicker() {
    if (disabled) return;
    setPickerOpen(true);
  }

  return (
    <section
      className="rounded-2xl border border-border bg-card p-5 shadow-sm"
      aria-labelledby="cover-image-heading"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="cover-image-heading" className="text-base font-semibold text-foreground">
            Cover image
          </h2>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            Image settings for the picture selected in the article content, or choose a cover
            directly.
          </p>
        </div>
        {coverImageId ? (
          <Badge variant={isCover ? "success" : "outline"} className="shrink-0">
            {isCover ? (
              <>
                <Star className="h-3 w-3" /> Cover
              </>
            ) : (
              "Cover set"
            )}
          </Badge>
        ) : null}
      </div>

      {!image ? (
        <div className="mt-4 space-y-4">
          {showSeparateCover && currentCover ? (
            <div className="overflow-hidden rounded-xl border border-border bg-background">
              <div className="relative aspect-video w-full bg-muted">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={currentCover.url}
                  alt={currentCover.alt || currentCover.altText || "Article cover image"}
                  className="h-full w-full object-cover"
                />
                <span className="absolute left-2.5 top-2.5 rounded-md bg-success px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-success-foreground shadow-sm">
                  Cover image
                </span>
              </div>
              <div className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-foreground">
                    {currentCover.fileName || "Cover image"}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-4 text-muted-foreground">
                    Used as the article cover image.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={openPicker}
                    disabled={disabled}
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Change cover
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={onCoverClear}
                    disabled={disabled}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </Button>
                </div>
              </div>
            </div>
          ) : null}

          <div className="rounded-xl border border-dashed border-border bg-muted/30 p-5 text-center">
            <span className="mx-auto mb-3 grid h-11 w-11 place-items-center rounded-full bg-background text-muted-foreground shadow-sm">
              <ImageIcon className="h-5 w-5" />
            </span>
            <p className="text-sm font-medium text-foreground">No image selected</p>
            <p className="mx-auto mt-1.5 max-w-xs text-xs leading-5 text-muted-foreground">
              {showSeparateCover
                ? "Click an image inside the editor content to manage its alt text and caption, or use the image button in the editor toolbar to add one."
                : "Upload a new cover image or select one from the media library right here. You can also click an image inside the editor content to manage its settings."}
            </p>
            {!showSeparateCover ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={openPicker}
                disabled={disabled}
                className="mt-3 w-full sm:w-auto"
              >
                <ImagePlus className="h-4 w-4" />
                Choose cover image
              </Button>
            ) : null}
            {coverImageId && !showSeparateCover ? (
              <p className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-primary/10 px-2.5 py-1.5 text-[11px] font-medium text-primary">
                <Info className="h-3.5 w-3.5 shrink-0" />
                A cover image is already set. Select it in the editor to edit or uncheck it.
              </p>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          <div className="relative overflow-hidden rounded-xl border border-border bg-muted">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={image.src}
              alt={image.alt || "Selected article image"}
              className="aspect-video w-full object-cover"
            />
            <span
              className={cn(
                "absolute left-2.5 top-2.5 rounded-md px-2 py-1 text-[10px] font-semibold uppercase tracking-wide shadow-sm",
                isCover ? "bg-success text-success-foreground" : "bg-background/90 text-foreground"
              )}
            >
              {isCover ? "Cover image" : "Selected image"}
            </span>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="article-image-alt">Alt text</Label>
            <Input
              id="article-image-alt"
              value={image.alt}
              onChange={(event) => onAltChange(event.target.value)}
              maxLength={200}
              placeholder="Describe the image for screen readers"
              disabled={disabled}
              autoComplete="off"
            />
            <p className="text-[11px] leading-4 text-muted-foreground">
              Saved to the image&apos;s <code className="rounded bg-muted px-1 py-0.5">alt</code>{" "}
              attribute.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="article-image-caption">Caption</Label>
            <Textarea
              id="article-image-caption"
              value={image.caption}
              onChange={(event) => onCaptionChange(event.target.value)}
              rows={2}
              maxLength={300}
              placeholder="Optional caption shown below the image"
              disabled={disabled}
              className="min-h-[68px] resize-y"
            />
            <p className="text-[11px] leading-4 text-muted-foreground">
              Stored in a <code className="rounded bg-muted px-1 py-0.5">figcaption</code> inside the
              article content.
            </p>
          </div>

          <label
            className={cn(
              "flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-background p-3 text-sm transition-colors",
              isCover && "border-primary/50 bg-primary/5",
              (disabled || !image.persisted) && "cursor-not-allowed opacity-70"
            )}
          >
            <input
              type="checkbox"
              checked={isCover}
              onChange={(event) => onCoverChange(event.target.checked)}
              disabled={disabled || !image.persisted}
              className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
              aria-describedby="cover-image-help"
            />
            <span className="min-w-0">
              <strong className="block text-sm font-medium text-foreground">Use as cover image</strong>
              <small id="cover-image-help" className="mt-0.5 block text-xs leading-4 text-muted-foreground">
                {image.persisted
                  ? "Checking this sets the selected image as the article cover. Unchecking clears it."
                  : "This image is not stored in the media library, so it cannot be used as the cover. Re-insert it from the library."}
              </small>
            </span>
          </label>

          {showSeparateCover && currentCover ? (
            <div className="rounded-xl border border-border bg-background p-3">
              <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                Current cover image
              </p>
              <div className="mt-2 flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={currentCover.url}
                  alt={currentCover.alt || currentCover.altText || "Article cover image"}
                  className="h-12 w-20 shrink-0 rounded-lg border border-border object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-foreground">
                    {currentCover.fileName || "Cover image"}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-4 text-muted-foreground">
                    Shown as the article cover until you change or remove it.
                  </p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={openPicker}
                  disabled={disabled}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Change cover
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onCoverClear}
                  disabled={disabled}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </Button>
              </div>
            </div>
          ) : null}

          {(!showSeparateCover || !currentCover) && (
            <div className="space-y-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={openPicker}
                disabled={disabled}
                className="w-full"
              >
                <ImagePlus className="h-4 w-4" />
                {coverImageId ? "Change cover image" : "Choose cover image"}
              </Button>
              <p className="text-center text-[11px] leading-4 text-muted-foreground">
                Upload or pick a cover from the media library without inserting it into the story.
              </p>
            </div>
          )}

          {!isCover && !disabled && image.persisted && !coverImageId ? (
            <p className="flex items-start gap-1.5 text-[11px] leading-4 text-muted-foreground">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Selecting an image does not change the cover automatically.
            </p>
          ) : null}
        </div>
      )}

      <MediaPickerModal
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        onSelect={onCoverSelect}
        selectedId={coverImageId}
        title="Choose cover image"
        description="Upload a new image or select one from the media library to use as the article cover."
      />
    </section>
  );
}
