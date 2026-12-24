import type { MediaStatus } from "@/lib/api";

export const IMAGE_ACCEPT = "image/jpeg,image/png,image/webp,image/gif";

const MIME_EXTENSIONS: Record<string, string[]> = {
  "image/jpeg": ["jpg", "jpeg"],
  "image/png": ["png"],
  "image/webp": ["webp"],
  "image/gif": ["gif"],
};

export const MIME_LABELS: Record<string, string> = {
  "image/jpeg": "JPEG",
  "image/png": "PNG",
  "image/webp": "WebP",
  "image/gif": "GIF",
};

export function mimeLabel(mimeType: string | null | undefined): string {
  if (!mimeType) return "Unknown";
  return MIME_LABELS[mimeType] ?? mimeType.replace("image/", "").toUpperCase();
}

/** Returns a user-facing validation error, or null when the file looks valid. */
export function validateImageFile(file: File, status: MediaStatus | null): string | null {
  const allowed = status?.allowedMimeTypes ?? Object.keys(MIME_EXTENSIONS);
  if (!allowed.includes(file.type)) {
    return "Unsupported file type. Upload a JPEG, PNG, WebP or GIF image.";
  }
  const extensions = MIME_EXTENSIONS[file.type] ?? [];
  const ext = file.name.includes(".") ? file.name.split(".").pop()!.toLowerCase() : "";
  if (!extensions.includes(ext)) {
    return "The file extension does not match its image type.";
  }
  const maxBytes = status?.maxUploadBytes ?? 5 * 1024 * 1024;
  if (file.size > maxBytes) {
    const mb = (maxBytes / (1024 * 1024)).toFixed(1);
    return `Image is too large. The maximum size is ${mb} MB.`;
  }
  if (file.size === 0) {
    return "The selected file is empty.";
  }
  return null;
}
