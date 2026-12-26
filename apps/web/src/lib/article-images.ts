import type { MediaItem } from "@/lib/api";

export interface ArticleImageInfo {
  id: string;
  src: string;
  alt: string;
  caption: string;
  /** True when the id belongs to a persisted Media record (Mongo ObjectId). */
  persisted: boolean;
}

function hashString(value: string): string {
  let hash = 5381;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 33) ^ value.charCodeAt(index);
  }
  return (hash >>> 0).toString(36);
}

export function isPersistedMediaId(id: string | null | undefined): boolean {
  return Boolean(id && /^[a-f0-9]{24}$/i.test(id));
}

/**
 * Legacy content (or pasted HTML) may contain images without a media id.
 * Assign a stable, deterministic id based on the image source and position so
 * selection, alt text and caption edits can be persisted back into the HTML.
 */
export function ensureImageMediaIds(html: string): string {
  if (!html || typeof document === "undefined") return html;
  const doc = new DOMParser().parseFromString(html, "text/html");
  const images = Array.from(doc.querySelectorAll("img"));
  let changed = false;
  let legacyIndex = 0;

  for (const image of images) {
    if (image.getAttribute("data-media-id")) continue;
    const src = image.getAttribute("src") ?? "";
    image.setAttribute("data-media-id", `legacy-${hashString(`${src}:${legacyIndex}`)}`);
    legacyIndex += 1;
    if (!image.hasAttribute("alt")) image.setAttribute("alt", "");
    if (!image.hasAttribute("loading")) image.setAttribute("loading", "lazy");
    changed = true;
  }

  return changed ? doc.body.innerHTML : html;
}

function readImageInfo(image: HTMLImageElement, id: string): ArticleImageInfo {
  const figure = image.parentElement?.tagName === "FIGURE" ? image.parentElement : null;
  const caption = figure?.querySelector("figcaption")?.textContent ?? "";
  return {
    id,
    src: image.getAttribute("src") ?? "",
    alt: image.getAttribute("alt") ?? "",
    caption,
    persisted: isPersistedMediaId(id),
  };
}

/** Parse the selected image's current attributes from the editor HTML. */
export function getSelectedArticleImage(html: string, imageId: string | null): ArticleImageInfo | null {
  if (!html || !imageId || typeof document === "undefined") return null;
  const doc = new DOMParser().parseFromString(html, "text/html");
  const image = Array.from(doc.querySelectorAll("img")).find(
    (element) => element.getAttribute("data-media-id") === imageId
  );
  return image ? readImageInfo(image, imageId) : null;
}

/**
 * Update alt text and/or caption for the image identified by its
 * data-media-id inside the editor HTML. Alt text is written to the `<img alt>`
 * attribute; caption is written to a `<figcaption>` inside a wrapping
 * `<figure>`. Clearing the caption removes the `<figcaption>`.
 */
export function updateImageInHtml(
  html: string,
  imageId: string,
  updates: { alt?: string; caption?: string }
): string {
  if (!html || !imageId || typeof document === "undefined") return html;
  const doc = new DOMParser().parseFromString(html, "text/html");
  const image = Array.from(doc.querySelectorAll("img")).find(
    (element) => element.getAttribute("data-media-id") === imageId
  );
  if (!image) return html;

  if (updates.alt !== undefined) {
    image.setAttribute("alt", updates.alt);
  }

  if (updates.caption !== undefined) {
    const caption = updates.caption.trim();
    let figure = image.parentElement?.tagName === "FIGURE" ? image.parentElement : null;
    let figcaption = figure?.querySelector("figcaption") ?? null;

    if (!caption) {
      if (figcaption) figcaption.remove();
      if (
        figure &&
        !figure.querySelector("figcaption") &&
        figure.children.length === 1 &&
        figure.firstElementChild === image &&
        figure.parentNode
      ) {
        figure.parentNode.insertBefore(image, figure);
        figure.remove();
      }
    } else {
      if (!figure) {
        figure = doc.createElement("figure");
        image.parentNode?.insertBefore(figure, image);
        figure.appendChild(image);
      }
      if (!figcaption) {
        figcaption = doc.createElement("figcaption");
        figure.appendChild(figcaption);
      }
      figcaption.textContent = caption;
    }
  }

  return doc.body.innerHTML;
}

/** Convert an uploaded/picked media record into the shape used by the editor. */
export function mediaToEditorImage(media: MediaItem): ArticleImageInfo {
  return {
    id: media.id,
    src: media.url,
    alt: media.altText || media.fileName || "Article image",
    caption: "",
    persisted: true,
  };
}
