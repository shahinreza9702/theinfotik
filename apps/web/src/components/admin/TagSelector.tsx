"use client";

import * as React from "react";
import { Loader2, Plus, Tag as TagIcon, X } from "lucide-react";
import { toast } from "sonner";
import { apiFetch, errorMessage, Tag } from "@/lib/api";
import { cn } from "@/lib/utils";

export interface SelectedTag {
  id: string;
  name: string;
  slug?: string;
}

interface TagSelectorProps {
  value: SelectedTag[];
  onChange: (tags: SelectedTag[]) => void;
  disabled?: boolean;
  error?: boolean;
  maxTags?: number;
}

export function TagSelector({
  value,
  onChange,
  disabled = false,
  error = false,
  maxTags = 25,
}: TagSelectorProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [query, setQuery] = React.useState("");
  const [suggestions, setSuggestions] = React.useState<Tag[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [open, setOpen] = React.useState(false);
  const [creating, setCreating] = React.useState(false);

  const trimmed = query.trim();
  const selectedIds = React.useMemo(() => new Set(value.map((tag) => tag.id)), [value]);
  const selectedNames = React.useMemo(
    () => new Set(value.map((tag) => tag.name.trim().toLowerCase())),
    [value]
  );
  const visibleSuggestions = suggestions.filter((tag) => !selectedIds.has(tag.id));
  const exactSuggestion = visibleSuggestions.find(
    (tag) => tag.name.trim().toLowerCase() === trimmed.toLowerCase()
  );
  const alreadySelected = Boolean(trimmed) && selectedNames.has(trimmed.toLowerCase());
  const canCreate =
    Boolean(trimmed) &&
    !exactSuggestion &&
    !alreadySelected &&
    value.length < maxTags &&
    !creating;

  React.useEffect(() => {
    if (!open) return;
    let active = true;
    const timer = window.setTimeout(() => {
      setLoading(true);
      const params = new URLSearchParams({ limit: "12" });
      if (trimmed) params.set("q", trimmed);
      apiFetch<Tag[]>(`/tags/suggestions?${params.toString()}`)
        .then((payload) => {
          if (!active) return;
          setSuggestions(payload.data);
          setLoading(false);
        })
        .catch(() => {
          if (!active) return;
          setSuggestions([]);
          setLoading(false);
        });
    }, 180);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [open, trimmed]);

  React.useEffect(() => {
    function handlePointerDown(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, []);

  function addTag(tag: { id: string; name: string; slug?: string }) {
    const normalized = tag.name.trim().toLowerCase();
    if (value.some((item) => item.id === tag.id || item.name.trim().toLowerCase() === normalized)) {
      setQuery("");
      return;
    }
    if (value.length >= maxTags) {
      toast.error(`You can add up to ${maxTags} tags.`);
      return;
    }
    onChange([...value, { id: tag.id, name: tag.name, slug: tag.slug }]);
    setQuery("");
    inputRef.current?.focus();
  }

  function removeTag(id: string) {
    onChange(value.filter((tag) => tag.id !== id));
  }

  async function createTag() {
    if (!trimmed || creating) return;
    if (value.length >= maxTags) {
      toast.error(`You can add up to ${maxTags} tags.`);
      return;
    }
    if (alreadySelected) {
      toast.info(`"${trimmed}" is already added to this article.`);
      setQuery("");
      return;
    }
    setCreating(true);
    try {
      const payload = await apiFetch<Tag>("/tags", {
        method: "POST",
        body: { name: trimmed },
      });
      addTag(payload.data);
      const wasCreated = (payload.meta as { created?: boolean } | undefined)?.created !== false;
      toast.success(wasCreated ? `Tag "${payload.data.name}" created` : `Existing tag "${payload.data.name}" added`);
    } catch (err) {
      toast.error(errorMessage(err, "Could not create the tag."));
    } finally {
      setCreating(false);
    }
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace" && query === "" && value.length > 0) {
      removeTag(value[value.length - 1].id);
      return;
    }
    if (event.key === "Escape") {
      setOpen(false);
      return;
    }
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      if (!trimmed || creating) return;
      if (exactSuggestion) {
        addTag(exactSuggestion);
      } else if (canCreate) {
        void createTag();
      }
    }
  }

  const atLimit = value.length >= maxTags;

  return (
    <div ref={containerRef} className="relative">
      <div
        onClick={() => {
          if (!disabled) {
            setOpen(true);
            inputRef.current?.focus();
          }
        }}
        className={cn(
          "flex min-h-10 w-full flex-wrap items-center gap-1.5 rounded-lg border border-input bg-card px-2.5 py-2 shadow-sm transition-colors focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/40",
          error && "border-destructive focus-within:ring-destructive/20",
          disabled && "cursor-not-allowed opacity-60"
        )}
      >
        {value.map((tag) => (
          <span
            key={tag.id}
            className="inline-flex max-w-full items-center gap-1 rounded-md border border-border bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground"
          >
            <TagIcon className="h-3 w-3 shrink-0 text-muted-foreground" />
            <span className="truncate">{tag.name}</span>
            {!disabled ? (
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  removeTag(tag.id);
                }}
                className="ml-0.5 rounded p-0.5 text-muted-foreground transition-colors hover:bg-background hover:text-destructive"
                aria-label={`Remove tag ${tag.name}`}
              >
                <X className="h-3 w-3" />
              </button>
            ) : null}
          </span>
        ))}
        {!disabled ? (
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={handleKeyDown}
            disabled={atLimit}
            placeholder={atLimit ? `Maximum of ${maxTags} tags reached` : value.length === 0 ? "Search or create tags…" : "Add another tag…"}
            className="min-w-[130px] flex-1 border-0 bg-transparent px-1 py-0.5 text-sm text-foreground outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed"
            aria-label="Add tags"
            aria-expanded={open}
            aria-controls="tag-selector-listbox"
            role="combobox"
            aria-autocomplete="list"
          />
        ) : null}
      </div>
      <div className="mt-1.5 flex items-center justify-between text-[11px] text-muted-foreground">
        <span>Press Enter or comma to add. Case-insensitive, no duplicates.</span>
        <span>
          {value.length}/{maxTags}
        </span>
      </div>

      {open && !disabled ? (
        <div
          id="tag-selector-listbox"
          role="listbox"
          aria-label="Tag suggestions"
          className="absolute left-0 right-0 top-[calc(100%+4px)] z-40 max-h-64 overflow-y-auto rounded-xl border border-border bg-popover p-1.5 text-popover-foreground shadow-xl admin-scrollbar"
        >
          {loading ? (
            <div className="flex items-center gap-2 px-2.5 py-2 text-xs text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Searching tags…
            </div>
          ) : null}

          {!loading && visibleSuggestions.length > 0 ? (
            <div>
              <p className="px-2.5 pb-1 pt-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Suggestions
              </p>
              {visibleSuggestions.map((tag) => {
                const isExact = trimmed && tag.name.trim().toLowerCase() === trimmed.toLowerCase();
                return (
                  <button
                    key={tag.id}
                    type="button"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => addTag(tag)}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors hover:bg-accent hover:text-accent-foreground",
                      isExact && "bg-accent/60"
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <TagIcon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                      <span className="truncate font-medium">{tag.name}</span>
                    </span>
                    <span className="shrink-0 text-[11px] text-muted-foreground">
                      {tag.articleCount ?? 0} {(tag.articleCount ?? 0) === 1 ? "article" : "articles"}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : null}

          {canCreate ? (
            <button
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => void createTag()}
              disabled={creating}
              className={cn(
                "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm font-medium text-primary transition-colors hover:bg-primary/10 disabled:opacity-60",
                visibleSuggestions.length > 0 && "mt-1 border-t border-border pt-2.5"
              )}
            >
              {creating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              {creating ? "Creating tag…" : `Create tag "${trimmed}"`}
            </button>
          ) : null}

          {!loading && visibleSuggestions.length === 0 && !canCreate ? (
            <p className="px-2.5 py-2 text-xs text-muted-foreground">
              {alreadySelected
                ? `"${trimmed}" is already added to this article.`
                : atLimit
                  ? `Maximum of ${maxTags} tags reached.`
                  : trimmed
                    ? "No matching tags. Press Enter to create a new tag."
                    : "No tags yet. Type a name to create one."}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
