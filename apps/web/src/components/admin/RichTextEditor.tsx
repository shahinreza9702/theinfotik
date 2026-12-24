"use client";

import * as React from "react";
import {
  Bold,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Pilcrow,
  Quote,
  Redo2,
  Strikethrough,
  Underline,
  Undo2,
} from "lucide-react";
import { toast } from "sonner";
import { MediaPickerModal } from "@/components/admin/MediaPickerModal";
import { Button } from "@/components/ui/button";
import { MediaItem, readingTime } from "@/lib/api";
import { cn } from "@/lib/utils";

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  disabled?: boolean;
  error?: boolean;
  "aria-label"?: string;
  coverImageId?: string | null;
  onCoverImageChange?: (id: string | null) => void;
  onImageSelect?: (image: { id: string; src: string; alt: string; caption: string }) => void;
}

function stripTags(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

export function RichTextEditor({
  value,
  onChange,
  placeholder = "Write the article content…",
  disabled = false,
  error = false,
  "aria-label": ariaLabel = "Article content",
  coverImageId,
  onCoverImageChange,
  onImageSelect,
}: RichTextEditorProps) {
  const editorRef = React.useRef<HTMLDivElement>(null);
  const savedRangeRef = React.useRef<Range | null>(null);
  const [pickerOpen, setPickerOpen] = React.useState(false);
  const [selectedImage, setSelectedImage] = React.useState<HTMLImageElement | null>(null);

  React.useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    if (document.activeElement !== editor && editor.innerHTML !== value) {
      editor.innerHTML = value || "";
    }
  }, [value]);

  React.useEffect(() => {
    if (!editorRef.current) return;
    editorRef.current.querySelectorAll("img[data-editor-selected]").forEach((node) => node.removeAttribute("data-editor-selected"));
    selectedImage?.setAttribute("data-editor-selected", "true");
  }, [selectedImage]);

  function emit() {
    onChange(editorRef.current?.innerHTML ?? "");
  }

  function runCommand(command: string, arg?: string) {
    if (disabled) return;
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();
    document.execCommand(command, false, arg);
    emit();
  }

  function handleLink() {
    if (disabled) return;
    const selection = window.getSelection();
    const selected = selection?.toString().trim() ?? "";
    if (!selected) {
      toast.info("Select the text you want to link first.");
      return;
    }
    const entered = window.prompt("Link URL (https://…)", "https://");
    if (entered === null) return;
    const url = entered.trim();
    if (!url) {
      runCommand("unlink");
      return;
    }
    try {
      const parsed = new URL(url);
      if (!["http:", "https:", "mailto:"].includes(parsed.protocol)) throw new Error("invalid");
    } catch {
      toast.error("Enter a valid URL starting with http:// or https://.");
      return;
    }
    runCommand("createLink", url);
  }

  function openPicker() {
    if (disabled) return;
    const selection = window.getSelection();
    if (selection && selection.rangeCount > 0 && editorRef.current) {
      const range = selection.getRangeAt(0);
      if (editorRef.current.contains(range.commonAncestorContainer)) {
        savedRangeRef.current = range.cloneRange();
      }
    }
    setPickerOpen(true);
  }

  function insertImage(media: MediaItem) {
    setPickerOpen(false);
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();

    const figure = document.createElement("figure");
    const img = document.createElement("img");
    img.src = media.url;
    img.alt = media.altText || media.fileName || "Article image";
    img.dataset.mediaId = media.id;
    img.loading = "lazy";
    figure.appendChild(img);

    const selection = window.getSelection();
    const range = savedRangeRef.current;
    if (selection && range) {
      selection.removeAllRanges();
      selection.addRange(range);
      range.deleteContents();
      range.insertNode(figure);
      const after = document.createRange();
      after.setStartAfter(figure);
      after.collapse(true);
      selection.removeAllRanges();
      selection.addRange(after);
    } else {
      editor.appendChild(figure);
    }
    const paragraph = document.createElement("p");
    paragraph.appendChild(document.createElement("br"));
    figure.after(paragraph);
    const caret = document.createRange();
    caret.setStart(paragraph, 0);
    caret.collapse(true);
    if (selection) {
      selection.removeAllRanges();
      selection.addRange(caret);
    }
    savedRangeRef.current = null;
    setSelectedImage(img);
    onImageSelect?.({ id: media.id, src: img.src, alt: img.alt, caption: "" });
    emit();
  }

  function handleInput() {
    emit();
  }

  function handleBlur() {
    const editor = editorRef.current;
    if (!editor) return;
    if (editor.innerHTML === "<br>" || editor.innerHTML === "<div><br></div>") {
      editor.innerHTML = "";
      emit();
    }
  }

  function handlePaste(event: React.ClipboardEvent<HTMLDivElement>) {
    if (disabled) return;
    event.preventDefault();
    const text = event.clipboardData.getData("text/plain");
    if (!text) return;
    document.execCommand("insertText", false, text);
    emit();
  }

  const plainLength = stripTags(value).length;

  return (
    <>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_260px]">
      <div
        className={cn(
          "overflow-hidden rounded-xl border border-input bg-card shadow-sm transition-colors focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/30",
          error && "border-destructive focus-within:ring-destructive/20",
          disabled && "opacity-75"
        )}
      >
        <div
          className="sticky top-0 z-30 flex flex-wrap items-center gap-0.5 border-b border-border bg-card/95 p-1.5 shadow-sm backdrop-blur supports-[backdrop-filter]:bg-card/80"
          role="toolbar"
          aria-label="Formatting toolbar"
        >
          <Button
            variant="ghost"
            size="icon-sm"
            title="Paragraph"
            aria-label="Paragraph"
            disabled={disabled}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => runCommand("formatBlock", "<p>")}
          >
            <Pilcrow className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            title="Heading 2"
            aria-label="Heading 2"
            disabled={disabled}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => runCommand("formatBlock", "<h2>")}
          >
            <Heading2 className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            title="Heading 3"
            aria-label="Heading 3"
            disabled={disabled}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => runCommand("formatBlock", "<h3>")}
          >
            <Heading3 className="h-4 w-4" />
          </Button>
          <span className="mx-1 h-5 w-px bg-border" />
          <Button
            variant="ghost"
            size="icon-sm"
            title="Bold"
            aria-label="Bold"
            disabled={disabled}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => runCommand("bold")}
          >
            <Bold className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            title="Italic"
            aria-label="Italic"
            disabled={disabled}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => runCommand("italic")}
          >
            <Italic className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            title="Underline"
            aria-label="Underline"
            disabled={disabled}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => runCommand("underline")}
          >
            <Underline className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            title="Strikethrough"
            aria-label="Strikethrough"
            disabled={disabled}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => runCommand("strikeThrough")}
          >
            <Strikethrough className="h-4 w-4" />
          </Button>
          <span className="mx-1 h-5 w-px bg-border" />
          <Button
            variant="ghost"
            size="icon-sm"
            title="Bulleted list"
            aria-label="Bulleted list"
            disabled={disabled}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => runCommand("insertUnorderedList")}
          >
            <List className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            title="Numbered list"
            aria-label="Numbered list"
            disabled={disabled}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => runCommand("insertOrderedList")}
          >
            <ListOrdered className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            title="Blockquote"
            aria-label="Blockquote"
            disabled={disabled}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => runCommand("formatBlock", "<blockquote>")}
          >
            <Quote className="h-4 w-4" />
          </Button>
          <span className="mx-1 h-5 w-px bg-border" />
          <Button
            variant="ghost"
            size="icon-sm"
            title="Add link"
            aria-label="Add link"
            disabled={disabled}
            onMouseDown={(event) => event.preventDefault()}
            onClick={handleLink}
          >
            <Link2 className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            title="Insert image"
            aria-label="Insert image"
            disabled={disabled}
            onMouseDown={(event) => event.preventDefault()}
            onClick={openPicker}
          >
            <ImagePlus className="h-4 w-4" />
          </Button>
          <span className="mx-1 h-5 w-px bg-border" />
          <Button
            variant="ghost"
            size="icon-sm"
            title="Undo"
            aria-label="Undo"
            disabled={disabled}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => runCommand("undo")}
          >
            <Undo2 className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            title="Redo"
            aria-label="Redo"
            disabled={disabled}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => runCommand("redo")}
          >
            <Redo2 className="h-4 w-4" />
          </Button>
        </div>

        <div
          ref={editorRef}
          contentEditable={!disabled}
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label={ariaLabel}
          aria-disabled={disabled}
          data-placeholder={placeholder}
          onInput={handleInput}
          onBlur={handleBlur}
          onPaste={handlePaste}
          onClick={(event) => {
            const image = (event.target as HTMLElement).closest("img") as HTMLImageElement | null;
            if (image && editorRef.current?.contains(image)) {
              setSelectedImage(image);
              onImageSelect?.({ id: image.dataset.mediaId ?? "", src: image.src, alt: image.alt, caption: image.parentElement?.querySelector("figcaption")?.textContent ?? "" });
            }
          }}
          onMouseDown={(event) => {
            const image = (event.target as HTMLElement).closest("img");
            if (image) event.preventDefault();
          }}
          className="admin-editor admin-prose max-h-[560px] min-h-[380px] max-w-none overflow-y-auto px-4 py-4 text-sm focus:outline-none sm:px-5 sm:py-5"
        />

        <div className="flex items-center justify-between gap-3 border-t border-border px-3.5 py-2 text-[11px] text-muted-foreground">
          <span>{plainLength.toLocaleString()} characters</span>
          <span>~{readingTime(value)} min read</span>
        </div>
      </div>

      </div>

      <MediaPickerModal
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        onSelect={insertImage}
        title="Insert an image"
        description="Choose an image from the library or upload a new one to insert into the article."
      />
    </>
  );
}
