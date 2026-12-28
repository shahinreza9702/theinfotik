export type VideoProvider = "youtube" | "vimeo";

const YOUTUBE_HOSTS = new Set([
  "youtube.com",
  "m.youtube.com",
  "youtube-nocookie.com",
  "youtu.be",
]);

export function detectVideoProvider(value: string | null | undefined): VideoProvider | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    const host = url.hostname.replace(/^www\./, "").toLowerCase();
    if (YOUTUBE_HOSTS.has(host)) return "youtube";
    if (host === "vimeo.com" || host === "player.vimeo.com") return "vimeo";
  } catch {
    return null;
  }
  return null;
}

export function extractYouTubeId(value: string): string | null {
  try {
    const url = new URL(value);
    const host = url.hostname.replace(/^www\./, "").toLowerCase();
    if (host === "youtu.be") {
      const id = url.pathname.split("/").filter(Boolean)[0];
      return id && /^[a-zA-Z0-9_-]+$/.test(id) ? id : null;
    }
    const fromQuery = url.searchParams.get("v");
    if (fromQuery && /^[a-zA-Z0-9_-]+$/.test(fromQuery)) return fromQuery;
    const match = url.pathname.match(/^\/(?:embed|shorts|live|v)\/([a-zA-Z0-9_-]+)/);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

export function extractVimeoId(value: string): string | null {
  try {
    const url = new URL(value);
    const match = url.pathname.match(/^\/(?:video\/)?(\d+)(?:\/|$)/);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

export function getVideoEmbedUrl(
  value: string | null | undefined,
  preferredProvider?: string | null
): string | null {
  const detected = detectVideoProvider(value);
  if (!value || !detected) return null;
  const provider = preferredProvider === detected ? preferredProvider : detected;

  if (provider === "youtube") {
    const id = extractYouTubeId(value);
    return id ? `https://www.youtube.com/embed/${id}?rel=0&modestbranding=1` : null;
  }

  const id = extractVimeoId(value);
  return id ? `https://player.vimeo.com/video/${id}?byline=0&portrait=0` : null;
}

export function isValidVideoUrl(value: string | null | undefined): boolean {
  return Boolean(getVideoEmbedUrl(value));
}

export function formatVideoDuration(seconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const remainder = safeSeconds % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
  }
  return `${minutes}:${String(remainder).padStart(2, "0")}`;
}
