"use client";

import * as React from "react";
import { Code2, ImagePlus, List, Minus, Plus, Quote, Trash2 } from "lucide-react";
import { MediaPickerModal } from "@/components/admin/MediaPickerModal";
import { MediaItem } from "@/lib/api";

type BlockType = "paragraph" | "heading" | "image" | "list" | "quote" | "code";
type Block = { id: string; type: BlockType; text: string; level?: "h2" | "h3"; image?: MediaItem | null };

interface ArticleBlockEditorProps { value: string; onChange: (html: string) => void; coverImageId?: string | null; onCoverImageChange?: (id: string | null) => void; "aria-label"?: string; }

const uid = () => Math.random().toString(36).slice(2);
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[char] ?? char));
const toHtml = (blocks: Block[]) => blocks.map((block) => { const text = escapeHtml(block.text).replace(/\n/g, "<br />"); if (block.type === "heading") return `<${block.level ?? "h2"}>${text}</${block.level ?? "h2"}>`; if (block.type === "quote") return `<blockquote>${text}</blockquote>`; if (block.type === "code") return `<pre><code>${text}</code></pre>`; if (block.type === "list") return `<ul>${block.text.split("\n").filter(Boolean).map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ul>`; if (block.type === "image" && block.image) return `<figure><img src="${block.image.url}" alt="${escapeHtml(block.image.altText || block.image.fileName)}" /></figure>`; return `<p>${text}</p>`; }).join("");

function parseInitial(value: string): Block[] { if (!value.replace(/<[^>]+>/g, "").trim()) return [{ id: uid(), type: "paragraph", text: "" }]; const root = document.createElement("div"); root.innerHTML = value; return Array.from(root.children).map((node) => { const tag = node.tagName.toLowerCase(); const type: BlockType = tag.startsWith("h") ? "heading" : tag === "blockquote" ? "quote" : tag === "pre" ? "code" : tag === "ul" ? "list" : tag === "figure" ? "image" : "paragraph"; return { id: uid(), type, text: type === "list" ? Array.from(node.querySelectorAll("li")).map((li) => li.textContent ?? "").join("\n") : node.textContent ?? "", level: tag === "h3" ? "h3" : "h2" }; }); }

export function ArticleBlockEditor({ value, onChange, coverImageId, onCoverImageChange }: ArticleBlockEditorProps) {
  const [blocks, setBlocks] = React.useState<Block[]>(() => typeof document === "undefined" ? [{ id: "initial", type: "paragraph", text: "" }] : parseInitial(value));
  const [picker, setPicker] = React.useState<string | null>(null);
  const update = (next: Block[]) => { setBlocks(next); onChange(toHtml(next)); };
  const add = (type: BlockType) => update([...blocks, { id: uid(), type, text: type === "heading" ? "" : "", level: "h2", image: null }]);
  const change = (id: string, patch: Partial<Block>) => update(blocks.map((block) => block.id === id ? { ...block, ...patch } : block));
  const remove = (id: string) => update(blocks.length === 1 ? [{ id: uid(), type: "paragraph", text: "" }] : blocks.filter((block) => block.id !== id));
  const labels: Record<BlockType, string> = { paragraph: "Paragraph", heading: "Heading", image: "Image", list: "List", quote: "Quote", code: "Code" };
  return <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
    <div className="sticky top-0 z-40 flex flex-wrap items-center gap-2 border-b bg-card/95 px-4 py-3 shadow-md backdrop-blur"><span className="mr-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">Add block</span>{(["paragraph", "heading", "image", "list", "quote", "code"] as BlockType[]).map((type) => <button key={type} type="button" onClick={() => add(type)} className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium transition hover:border-primary hover:bg-primary/10"><Plus className="h-3.5 w-3.5" />{labels[type]}</button>)}</div>
    <div className="max-h-[720px] space-y-4 overflow-y-auto bg-muted/20 p-4 sm:p-6">{blocks.map((block, index) => <section key={block.id} className="rounded-2xl border bg-background p-4 shadow-sm sm:p-5"><div className="mb-4 flex items-center justify-between"><span className="text-sm font-semibold">{index + 1}. {labels[block.type]}</span><button type="button" onClick={() => remove(block.id)} className="inline-flex items-center gap-1 text-sm text-destructive hover:underline"><Trash2 className="h-3.5 w-3.5" /> Remove</button></div>
      {block.type === "heading" && <><select value={block.level ?? "h2"} onChange={(e) => change(block.id, { level: e.target.value as "h2" | "h3" })} className="mb-3 h-11 w-full rounded-xl border bg-background px-3 text-sm"><option value="h2">Heading 2</option><option value="h3">Heading 3</option></select><input value={block.text} onChange={(e) => change(block.id, { text: e.target.value })} placeholder="Enter heading" className="h-12 w-full rounded-xl border bg-background px-4 text-base outline-none focus:border-primary focus:ring-4 focus:ring-primary/10" /> </>}
      {(["paragraph", "list", "quote", "code"] as BlockType[]).includes(block.type) && <textarea value={block.text} onChange={(e) => change(block.id, { text: e.target.value })} placeholder={block.type === "paragraph" ? "Write paragraph content…" : block.type === "list" ? "One list item per line…" : block.type === "quote" ? "Write a quote…" : "Paste code…"} className="min-h-36 w-full resize-y rounded-xl border bg-background px-4 py-3 text-sm leading-6 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10" />}
      {block.type === "image" && <div className="space-y-3">{block.image ? <div className="relative overflow-hidden rounded-xl border"><img src={block.image.url} alt={block.image.altText || block.image.fileName} className="max-h-72 w-full object-cover" /><div className="flex flex-wrap items-center justify-between gap-3 p-3 text-sm"><span className="truncate font-medium">{block.image.fileName}</span><label className="inline-flex items-center gap-2"><input type="checkbox" checked={coverImageId === block.image.id} onChange={(e) => onCoverImageChange?.(e.target.checked ? block.image?.id ?? null : null)} /> Use as cover image</label></div></div> : <button type="button" onClick={() => setPicker(block.id)} className="flex min-h-36 w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed text-sm text-muted-foreground hover:border-primary hover:bg-primary/5"><ImagePlus className="h-7 w-7" />Choose image from media library</button>}{block.image && <button type="button" onClick={() => setPicker(block.id)} className="text-sm font-medium text-primary hover:underline">Change image</button>}</div>}
      {block.type === "quote" && <Quote className="mt-2 h-5 w-5 text-primary" />}{block.type === "code" && <Code2 className="mt-2 h-5 w-5 text-primary" />}{block.type === "list" && <List className="mt-2 h-5 w-5 text-primary" />}
    </section>)}</div>
    <MediaPickerModal open={Boolean(picker)} onOpenChange={(open) => !open && setPicker(null)} onSelect={(media) => { if (picker) change(picker, { image: media }); setPicker(null); }} title="Choose block image" description="Select an existing image or upload a new one." />
  </div>;
}
