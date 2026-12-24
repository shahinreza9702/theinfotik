"use client";

export interface SelectedArticleImage {
  id: string;
  src: string;
  alt: string;
  caption: string;
}

export function ArticleImageInspector({ image, coverImageId, onChange, onCoverChange }: { image: SelectedArticleImage | null; coverImageId: string | null; onChange: (image: SelectedArticleImage) => void; onCoverChange: (id: string | null) => void }) {
  if (!image) return <p className="mt-3 text-xs leading-5 text-muted-foreground">Click an image inside the editor to manage its alt text, caption, and cover status.</p>;
  return <div className="mt-4 space-y-3 rounded-xl border bg-muted/20 p-3">
    <img src={image.src} alt={image.alt || "Selected article image"} className="aspect-video w-full rounded-lg object-cover" />
    <label className="block text-xs font-medium">Alt text<input value={image.alt} onChange={(e) => onChange({ ...image, alt: e.target.value })} className="mt-1 h-10 w-full rounded-lg border bg-background px-3 text-sm" placeholder="Describe this image" /></label>
    <label className="block text-xs font-medium">Caption<textarea value={image.caption} onChange={(e) => onChange({ ...image, caption: e.target.value })} className="mt-1 min-h-20 w-full rounded-lg border bg-background px-3 py-2 text-sm" placeholder="Optional caption" /></label>
    <label className="flex items-center gap-2 rounded-lg border bg-background p-3 text-sm"><input type="checkbox" checked={coverImageId === image.id} onChange={(e) => onCoverChange(e.target.checked ? image.id : null)} className="h-4 w-4 accent-primary" /> Use as cover image</label>
  </div>;
}
