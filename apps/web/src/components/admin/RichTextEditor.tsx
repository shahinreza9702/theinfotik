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
  /** Parent-controlled id of the currently selected editor image. */
  selectedImageId?: string | null;
  /** Called when an image is clicked, inserted, or the selection is cleared. */
  onSelectImage?: (mediaId: string | null) => void;
  "aria-label"?: string;
}

const SELECTED_ATTR = "data-editor-selected";

function stripTags(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

/** Serialize editor DOM without the transient selection marker. */
function getCleanHtml(editor: HTMLDivElement): string {
  const clone = editor.cloneNode(true) as HTMLDivElement;
  clone.querySelectorAll(`img[${SELECTED_ATTR}]`).forEach((node) => {
    node.removeAttribute(SELECTED_ATTR);
  });
  return clone.innerHTML;
}

/** Mark exactly one image as selected so only it shows the outline. */
function applySelection(editor: HTMLDivElement, selectedImageId: string | null) {
  let matched = false;
  editor.querySelectorAll<HTMLImageElement>("img").forEach((image) => {
    const isTarget =
      Boolean(selectedImageId) &&
      !matched &&
      image.getAttribute("data-media-id") === selectedImageId;
    if (isTarget) {
      image.setAttribute(SELECTED_ATTR, "true");
      matched = true;
    } else {
      image.removeAttribute(SELECTED_ATTR);
    }
  });
}

function isTypingInEditor(editor: HTMLDivElement): boolean {
  return document.activeElement === editor;
}

export function RichTextEditor({
  value,
  onChange,
  placeholder = "Write the article content…",
  disabled = false,
  error = false,
  selectedImageId = null,
  onSelectImage,
  "aria-label": ariaLabel = "Article content",
}: RichTextEditorProps) {
  const editorRef = React.useRef<HTMLDivElement>(null);
  const savedRangeRef = React.useRef<Range | null>(null);
  const [pickerOpen, setPickerOpen] = React.useState(false);

  // Keep the contentEditable DOM in sync with the parent value, but never
  // overwrite it while the user is typing inside the editor.
  React.useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    if (!isTypingInEditor(editor) && getCleanHtml(editor) !== value) {
      editor.innerHTML = value || "";
    }
    applySelection(editor, selectedImageId);
  }, [value, selectedImageId]);

  function emit() {
    const editor = editorRef.current;
    if (!editor) return;
    onChange(getCleanHtml(editor));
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

    const figure = document.createElement("figure");
    const image = document.createElement("img");
    image.src = media.url;
    image.alt = media.altText || media.fileName || "Article image";
    image.dataset.mediaId = media.id;
    image.loading = "lazy";
    figure.appendChild(image);

    const range = savedRangeRef.current;
    let inserted = false;
    if (range && editor.contains(range.commonAncestorContainer)) {
      let block: Node | null = range.startContainer;
      while (block && block.parentNode !== editor) block = block.parentNode;
      if (block && block.parentNode === editor && block instanceof HTMLElement && block.tagName !== "FIGURE") {
        block.after(figure);
        inserted = true;
      }
    }
    if (!inserted) editor.appendChild(figure);

    const paragraph = document.createElement("p");
    paragraph.appendChild(document.createElement("br"));
    figure.after(paragraph);

    savedRangeRef.current = null;
    editor.focus();
    const selection = window.getSelection();
    if (selection) {
      const caret = document.createRange();
      caret.setStart(paragraph, 0);
      caret.collapse(true);
      selection.removeAllRanges();
      selection.addRange(caret);
    }

    onSelectImage?.(media.id);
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

  function handleEditorClick(event: React.MouseEvent<HTMLDivElement>) {
    if (disabled) return;
    const target = event.target as HTMLElement;
    const editor = editorRef.current;
    if (!editor) return;
    const image = target.closest("img") as HTMLImageElement | null;
    if (image && editor.contains(image)) {
      const mediaId = image.dataset.mediaId ?? "";
      if (mediaId) {
        onSelectImage?.(mediaId);
      } else {
        toast.error("This image is not linked to the media library. Remove it and insert it again.");
      }
      return;
    }
    onSelectImage?.(null);
  }

  const plainLength = stripTags(value).length;

  return (
    <>
      <div
        className={cn(
          "overflow-hidden rounded-xl border border-input bg-card shadow-sm transition-colors focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/30",
          error && "border-destructive focus-within:ring-destructive/20",
          disabled && "opacity-75"
        )}
      >
        <div
          className="flex flex-wrap items-center gap-0.5 border-b border-border bg-muted/30 p-1.5"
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
          onClick={handleEditorClick}
          onMouseDown={(event) => {
            const image = (event.target as HTMLElement).closest("img");
            if (image) event.preventDefault();
          }}
          onDragStart={(event) => {
            if ((event.target as HTMLElement).closest("img")) event.preventDefault();
          }}
          className="admin-editor admin-prose admin-scrollbar max-h-[600px] min-h-[380px] max-w-none overflow-y-auto px-4 py-4 text-sm focus:outline-none sm:px-5 sm:py-5"
        />

        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-border px-3.5 py-2 text-[11px] text-muted-foreground">
          <span>{plainLength.toLocaleString()} characters · ~{readingTime(value)} min read</span>
          <span className="inline-flex items-center gap-1.5">
            <ImagePlus className="h-3.5 w-3.5" />
            Click an image to edit its alt text, caption and cover status
          </span>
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
