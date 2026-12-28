"use client";

import { Video as VideoIcon } from "lucide-react";
import * as React from "react";
import { formatVideoDuration, getVideoEmbedUrl } from "@/lib/video";

interface VideoPlayerProps {
  videoUrl: string | null;
  videoProvider: string | null | undefined;
  videoDuration: number | null | undefined;
  width?: number;
  height?: number;
}

export default function VideoPlayer({
  videoUrl,
  videoProvider,
  videoDuration,
  width = 640,
  height = 360,
}: VideoPlayerProps) {
  const embedUrl = React.useMemo(
    () => getVideoEmbedUrl(videoUrl, videoProvider),
    [videoUrl, videoProvider]
  );

  if (!embedUrl) {
    return (
      <div className="video-player video-player--error" role="region" aria-label="Video player">
        <div className="video-player__placeholder">
          <VideoIcon className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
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
        {videoDuration ? (
          <p className="video-player__duration">
            <time dateTime={`PT${videoDuration}S`}>{formatVideoDuration(videoDuration)}</time>
          </p>
        ) : null}
      </div>
    </div>
  );
}
