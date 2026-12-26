"use client";

import * as React from "react";
import { Image as ImageIcon, Info, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ArticleImageInfo } from "@/lib/article-images";
import { cn } from "@/lib/utils";

interface ArticleCoverImagePanelProps {
  /** The image currently selected inside the rich text editor (parent-controlled). */
  image: ArticleImageInfo | null;
  /** Media id saved as the article cover, or null when no cover is set. */
  coverImageId: string | null;
  onAltChange: (alt: string) => void;
  onCaptionChange: (caption: string) => void;
  onCoverChange: (checked: boolean) => void;
  disabled?: boolean;
}

/**
 * Reusable cover-image panel rendered in the right sidebar of the article
 * editor. It hosts all per-image settings: preview, alt text, caption and the
 * cover-image checkbox. Only the currently selected editor image can be
 * marked as the cover; selecting an image never changes the cover by itself.
 */
export function ArticleCoverImagePanel({
  image,
  coverImageId,
  onAltChange,
  onCaptionChange,
  onCoverChange,
  disabled = false,
}: ArticleCoverImagePanelProps) {
  const isCover = Boolean(image && image.persisted && coverImageId === image.id);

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
            Image settings for the picture selected in the article content.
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
        <div className="mt-4 rounded-xl border border-dashed border-border bg-muted/30 p-5 text-center">
          <span className="mx-auto mb-3 grid h-11 w-11 place-items-center rounded-full bg-background text-muted-foreground shadow-sm">
            <ImageIcon className="h-5 w-5" />
          </span>
          <p className="text-sm font-medium text-foreground">No image selected</p>
          <p className="mx-auto mt-1.5 max-w-xs text-xs leading-5 text-muted-foreground">
            Click an image inside the editor content to manage its alt text, caption and cover
            status. Use the image button in the editor toolbar to add a new image.
          </p>
          {coverImageId ? (
            <p className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-primary/10 px-2.5 py-1.5 text-[11px] font-medium text-primary">
              <Info className="h-3.5 w-3.5 shrink-0" />
              A cover image is already set. Select it in the editor to edit or uncheck it.
            </p>
          ) : null}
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

          {!isCover && !disabled && image.persisted ? (
            <p className="flex items-start gap-1.5 text-[11px] leading-4 text-muted-foreground">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Selecting an image does not change the cover automatically.
            </p>
          ) : null}
        </div>
      )}
    </section>
  );
}
