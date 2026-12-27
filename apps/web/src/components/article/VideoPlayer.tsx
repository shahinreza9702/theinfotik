"use client";

import { Video as VideoIcon } from "lucide-react";
import * as React from "react";

interface VideoPlayerProps {
  videoUrl: string | null;
  videoProvider: string | null | undefined;
  videoDuration: number | null | undefined;
  width?: number;
  height?: number;
}

function detectProvider(url: string | null): "youtube" | "vimeo" | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    const host = u.hostname.replace("www.", "");
    if (host === "youtube.com" || host === "youtu.be" || host === "m.youtube.com") return "youtube";
    if (host === "vimeo.com" || host === "player.vimeo.com") return "vimeo";
  } catch {
    return null;
  }
  return null;
}

function extractYouTubeId(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname.includes("youtu.be")) return u.pathname.slice(1);
    const v = u.searchParams.get("v");
    if (v) return v;
    const embed = u.pathname.match(/^\/embed\/([a-zA-Z0-9_-]+)$/);
    if (embed) return embed[1];
  } catch {
    return null;
  }
  return null;
}

function extractVimeoId(url: string): string | null {
  try {
    const u = new URL(url);
    const match = u.pathname.match(/^\/(\d+)$/) || u.pathname.match(/^\/(\d+)\//);
    if (match) return match[1];
  } catch {
    return null;
  }
  return null;
}

export default function VideoPlayer({
  videoUrl,
  videoProvider,
  videoDuration,
  width = 640,
  height = 360,
}: VideoPlayerProps) {
  const provider = videoProvider || detectProvider(videoUrl);
  const embedUrl = React.useMemo(() => {
    if (!videoUrl || !provider) return null;
    if (provider === "youtube") {
      const id = extractYouTubeId(videoUrl);
      if (!id) return null;
      return `https://www.youtube.com/embed/${id}?rel=0&modestbranding=1`;
    }
    if (provider === "vimeo") {
      const id = extractVimeoId(videoUrl);
      if (!id) return null;
      return `https://player.vimeo.com/video/${id}?byline=0&portrait=0`;
    }
    return null;
  }, [videoUrl, provider]);

  if (!embedUrl) {
    return (
      <div className="video-player video-player--error" role="region" aria-label="Video player">
        <div className="video-player__placeholder">
          <VideoIcon className="h-8 w-8 text-muted-foreground" />
          <p className="video-player__error">Unable to load video. Please check the video URL.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="video-player" role="region" aria-label="Video player">
      <div className="video-player__wrapper" style={{ aspectRatio: `${width} / ${height}` }}>
        <iframe
          src={embedUrl}
          title="Video"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          sandbox="allow-same-origin allow-scripts allow-popups allow-presentation"
          loading="lazy"
          className="video-player__iframe"
        />
      </div>
      {videoDuration && (
        <p className="video-player__duration">
          <time dateTime={`PT${videoDuration}S`}>{Math.floor(videoDuration / 60)}:{String(videoDuration % 60).padStart(2, "0")}</time>
        </p>
      )}
    </div>
  );
}
