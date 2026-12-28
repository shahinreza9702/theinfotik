import type { BadgeProps } from "@/components/ui/badge";
import type {
  AdvertisementPlacement,
  AdvertisementStatus,
  AdvertisementType,
} from "@/lib/api";

export const ADVERTISEMENT_PLACEMENTS = [
  "HOME_TOP",
  "HOME_MIDDLE",
  "HOME_BOTTOM",
  "ARTICLE_TOP",
  "ARTICLE_INLINE",
  "ARTICLE_BOTTOM",
  "ARTICLE_SIDEBAR",
  "VIDEO_TOP",
  "VIDEO_BOTTOM",
  "VIDEO_SIDEBAR",
] as const satisfies readonly AdvertisementPlacement[];

export interface AdvertisementPlacementMeta {
  value: AdvertisementPlacement;
  label: string;
  description: string;
}

export interface AdvertisementPlacementGroup {
  label: string;
  placements: AdvertisementPlacementMeta[];
}

export const ADVERTISEMENT_PLACEMENT_GROUPS: AdvertisementPlacementGroup[] = [
  {
    label: "Homepage",
    placements: [
      {
        value: "HOME_TOP",
        label: "Top banner",
        description: "Below the homepage hero, before featured stories.",
      },
      {
        value: "HOME_MIDDLE",
        label: "Middle banner",
        description: "After the latest, magazine and trending spotlight.",
      },
      {
        value: "HOME_BOTTOM",
        label: "Bottom banner",
        description: "Above the newsletter signup.",
      },
    ],
  },
  {
    label: "Article pages",
    placements: [
      {
        value: "ARTICLE_TOP",
        label: "Above cover",
        description: "Between the article header and the cover image.",
      },
      {
        value: "ARTICLE_INLINE",
        label: "Inline in content",
        description: "Inserted at a safe block boundary inside the article body.",
      },
      {
        value: "ARTICLE_BOTTOM",
        label: "Below article",
        description: "After the article content, before related stories.",
      },
      {
        value: "ARTICLE_SIDEBAR",
        label: "Sidebar",
        description: "Right-hand sidebar on desktop; stacks below on smaller screens.",
      },
    ],
  },
  {
    label: "Video pages",
    placements: [
      {
        value: "VIDEO_TOP",
        label: "Above player",
        description: "Between the video header and the video player.",
      },
      {
        value: "VIDEO_BOTTOM",
        label: "Below video",
        description: "Below the video and transcript, before related stories.",
      },
      {
        value: "VIDEO_SIDEBAR",
        label: "Sidebar",
        description: "Right-hand sidebar on desktop; stacks below on smaller screens.",
      },
    ],
  },
];

export const ADVERTISEMENT_PLACEMENT_LABELS: Record<AdvertisementPlacement, string> = {
  HOME_TOP: "Homepage · Top",
  HOME_MIDDLE: "Homepage · Middle",
  HOME_BOTTOM: "Homepage · Bottom",
  ARTICLE_TOP: "Article · Above cover",
  ARTICLE_INLINE: "Article · Inline",
  ARTICLE_BOTTOM: "Article · Below article",
  ARTICLE_SIDEBAR: "Article · Sidebar",
  VIDEO_TOP: "Video · Above player",
  VIDEO_BOTTOM: "Video · Below video",
  VIDEO_SIDEBAR: "Video · Sidebar",
};

export const ADVERTISEMENT_PLACEMENT_OPTIONS: AdvertisementPlacementMeta[] =
  ADVERTISEMENT_PLACEMENT_GROUPS.flatMap((group) =>
    group.placements.map((placement) => ({
      ...placement,
      label: `${group.label} — ${placement.label}`,
    }))
  );

export const ADVERTISEMENT_TYPE_LABELS: Record<AdvertisementType, string> = {
  IMAGE: "Image",
  HTML: "HTML",
};

export const ADVERTISEMENT_STATUS_LABELS: Record<AdvertisementStatus, string> = {
  ACTIVE: "Active",
  INACTIVE: "Inactive",
  SCHEDULED: "Scheduled",
  EXPIRED: "Expired",
};

export const ADVERTISEMENT_STATUS_FILTERS: AdvertisementStatus[] = [
  "ACTIVE",
  "SCHEDULED",
  "EXPIRED",
  "INACTIVE",
];

export function advertisementStatusVariant(status: AdvertisementStatus): BadgeProps["variant"] {
  switch (status) {
    case "ACTIVE":
      return "success";
    case "SCHEDULED":
      return "warning";
    case "EXPIRED":
      return "secondary";
    case "INACTIVE":
      return "outline";
    default:
      return "secondary";
  }
}

/** True only for absolute http(s) URLs with a hostname. Rejects javascript:, data:, etc. */
export function isHttpUrl(value: string | null | undefined): boolean {
  if (!value) return false;
  try {
    const parsed = new URL(value.trim());
    return (parsed.protocol === "http:" || parsed.protocol === "https:") && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

/** Safe rel attribute for outbound advertisement links. */
export function buildAdvertisementRel(openInNewTab: boolean, relSponsored: boolean): string | undefined {
  const rel = [
    relSponsored ? "sponsored" : "",
    relSponsored ? "nofollow" : "",
    openInNewTab ? "noopener noreferrer" : "",
  ]
    .filter(Boolean)
    .join(" ");
  return rel || undefined;
}
