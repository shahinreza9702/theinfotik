import {
  Advertisement,
  AdvertisementStatus,
  AdvertisementType,
  Prisma,
} from "@prisma/client";
import sanitizeHtml from "sanitize-html";
import { AppError } from "../../utils/errors";
import { plainText } from "../../utils/sanitize";

export const PUBLIC_ADVERTISEMENT_STATUSES: AdvertisementStatus[] = [
  AdvertisementStatus.ACTIVE,
  AdvertisementStatus.SCHEDULED,
];

const AD_HTML_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [
    "p",
    "br",
    "strong",
    "b",
    "em",
    "i",
    "u",
    "s",
    "small",
    "ul",
    "ol",
    "li",
    "a",
    "img",
    "span",
    "div",
  ],
  allowedAttributes: {
    a: ["href", "title", "rel", "target"],
    img: ["src", "alt", "width", "height"],
  },
  allowedSchemes: ["http", "https"],
  allowedSchemesByTag: {
    a: ["http", "https"],
    img: ["http", "https"],
  },
  allowProtocolRelative: false,
  disallowedTagsMode: "discard",
};

export function isSafeHttpUrl(value: unknown): value is string {
  if (typeof value !== "string" || !value.trim()) return false;
  try {
    const url = new URL(value.trim());
    return (url.protocol === "http:" || url.protocol === "https:") && Boolean(url.hostname);
  } catch {
    return false;
  }
}

/**
 * Advertiser HTML is treated as untrusted input. Only a small, static subset
 * of formatting tags is retained; scripts, styles, iframes, forms, event
 * handlers and non-http(s) URLs are always stripped.
 */
export function sanitizeAdHtml(
  html: string,
  options: { openInNewTab: boolean; relSponsored: boolean }
): string {
  const allowedLinkProtocols = new Set(["http:", "https:"]);
  const sanitized = sanitizeHtml(html, {
    ...AD_HTML_OPTIONS,
    transformTags: {
      a: (tagName, attribs) => {
        const next: Record<string, string> = {};
        const rawHref = typeof attribs.href === "string" ? attribs.href.trim() : "";
        let safeHref = "";
        if (rawHref) {
          try {
            const parsed = new URL(rawHref);
            if (allowedLinkProtocols.has(parsed.protocol) && parsed.hostname) safeHref = parsed.toString();
          } catch {
            safeHref = "";
          }
        }
        if (safeHref) next.href = safeHref;
        if (attribs.title) next.title = attribs.title.slice(0, 160);
        if (safeHref) {
          const rel = [
            options.relSponsored ? "sponsored" : "",
            options.relSponsored ? "nofollow" : "",
            options.openInNewTab ? "noopener noreferrer" : "",
          ]
            .filter(Boolean)
            .join(" ");
          if (rel) next.rel = rel;
          if (options.openInNewTab) next.target = "_blank";
        }
        return { tagName, attribs: next };
      },
      img: (tagName, attribs) => {
        const next: Record<string, string> = {};
        const rawSrc = typeof attribs.src === "string" ? attribs.src.trim() : "";
        if (isSafeHttpUrl(rawSrc)) next.src = rawSrc;
        if (attribs.alt) next.alt = attribs.alt.slice(0, 240);
        if (attribs.width && /^\d{1,5}$/.test(attribs.width)) next.width = attribs.width;
        if (attribs.height && /^\d{1,5}$/.test(attribs.height)) next.height = attribs.height;
        return { tagName, attribs: next };
      },
    },
  });

  return sanitized.trim();
}

export function effectiveAdvertisementStatus(
  ad: Pick<Advertisement, "status" | "startDate" | "endDate">,
  now = new Date()
): AdvertisementStatus {
  if (ad.status === AdvertisementStatus.INACTIVE) return AdvertisementStatus.INACTIVE;
  if (ad.status === AdvertisementStatus.EXPIRED) return AdvertisementStatus.EXPIRED;
  if (ad.endDate && ad.endDate.getTime() < now.getTime()) return AdvertisementStatus.EXPIRED;
  if (ad.startDate && ad.startDate.getTime() > now.getTime()) return AdvertisementStatus.SCHEDULED;
  return AdvertisementStatus.ACTIVE;
}

export interface PublicAdvertisement {
  id: string;
  placement: Advertisement["placement"];
  adType: Advertisement["adType"];
  name: string;
  advertiserName: string;
  title: string | null;
  description: string | null;
  imageUrl: string | null;
  mobileImageUrl: string | null;
  targetUrl: string | null;
  htmlContent: string | null;
  openInNewTab: boolean;
  relSponsored: boolean;
  displayOrder: number;
}

/** Returns only display-safe fields for eligible advertisements. */
export function mapPublicAdvertisement(ad: Advertisement): PublicAdvertisement | null {
  const base = {
    id: ad.id,
    placement: ad.placement,
    adType: ad.adType,
    name: ad.name,
    advertiserName: ad.advertiserName,
    title: ad.title,
    description: ad.description,
    openInNewTab: ad.openInNewTab,
    relSponsored: ad.relSponsored,
    displayOrder: ad.displayOrder,
  };

  if (ad.adType === AdvertisementType.HTML) {
    const safeHtml = sanitizeAdHtml(ad.htmlContent ?? "", {
      openInNewTab: ad.openInNewTab,
      relSponsored: ad.relSponsored,
    });
    if (!safeHtml) return null;
    return {
      ...base,
      imageUrl: null,
      mobileImageUrl: null,
      targetUrl: null,
      htmlContent: safeHtml,
    };
  }

  if (!isSafeHttpUrl(ad.imageUrl) || !isSafeHttpUrl(ad.targetUrl)) return null;
  return {
    ...base,
    imageUrl: ad.imageUrl.trim(),
    mobileImageUrl: isSafeHttpUrl(ad.mobileImageUrl) ? ad.mobileImageUrl.trim() : null,
    targetUrl: ad.targetUrl.trim(),
    htmlContent: null,
  };
}

export function mapAdminAdvertisement(ad: Advertisement) {
  return {
    ...ad,
    effectiveStatus: effectiveAdvertisementStatus(ad),
  };
}

export interface AdvertisementInput {
  name?: string;
  advertiserName?: string;
  title?: string | null;
  description?: string | null;
  imageUrl?: string | null;
  mobileImageUrl?: string | null;
  targetUrl?: string | null;
  htmlContent?: string | null;
  placement?: Advertisement["placement"];
  adType?: Advertisement["adType"];
  status?: "ACTIVE" | "INACTIVE" | "SCHEDULED";
  displayOrder?: number;
  startDate?: Date | null;
  endDate?: Date | null;
  openInNewTab?: boolean;
  relSponsored?: boolean;
}

function validationError(field: string, message: string): AppError {
  return new AppError(422, "Validation failed", "VALIDATION_ERROR", [{ path: field, message }]);
}

function safeText(value: string | null | undefined, max: number): string | null {
  if (value === null || value === undefined) return null;
  const clean = plainText(value).slice(0, max).trim();
  return clean || null;
}

/**
 * Builds a validated, sanitized Prisma payload for create (existing=null) or
 * update. Cross-field rules such as date ranges and ad-type requirements are
 * enforced here so both create and update paths behave consistently.
 */
export function prepareAdvertisementData(
  input: AdvertisementInput,
  existing: Advertisement | null = null
): Prisma.AdvertisementUncheckedCreateInput | Prisma.AdvertisementUncheckedUpdateInput {
  const adType = input.adType ?? existing?.adType ?? AdvertisementType.IMAGE;
  const placement = input.placement ?? existing?.placement;
  if (!placement) throw validationError("placement", "Choose a placement.");

  const rawName = input.name ?? existing?.name ?? "";
  const name = safeText(rawName, 120);
  if (!name || name.length < 2) throw validationError("name", "Name must be between 2 and 120 characters.");

  const rawAdvertiser = input.advertiserName ?? existing?.advertiserName ?? "";
  const advertiserName = safeText(rawAdvertiser, 120);
  if (!advertiserName || advertiserName.length < 2) {
    throw validationError("advertiserName", "Advertiser name must be between 2 and 120 characters.");
  }

  const title = input.title !== undefined ? safeText(input.title, 160) : existing?.title ?? null;
  const description =
    input.description !== undefined ? safeText(input.description, 600) : existing?.description ?? null;

  const startDate = input.startDate !== undefined ? input.startDate : existing?.startDate ?? null;
  const endDate = input.endDate !== undefined ? input.endDate : existing?.endDate ?? null;
  if (startDate && endDate && endDate.getTime() <= startDate.getTime()) {
    throw validationError("endDate", "End date must be after the start date.");
  }

  const status = input.status ?? existing?.status ?? AdvertisementStatus.ACTIVE;
  if (status === "SCHEDULED") {
    if (!startDate) {
      throw validationError("startDate", "Scheduled advertisements require a start date.");
    }
    if (startDate.getTime() <= Date.now()) {
      throw validationError("startDate", "Scheduled advertisements require a start date in the future.");
    }
  }

  const openInNewTab = input.openInNewTab ?? existing?.openInNewTab ?? true;
  const relSponsored = input.relSponsored ?? existing?.relSponsored ?? true;
  const displayOrder = input.displayOrder ?? existing?.displayOrder ?? 0;

  let imageUrl: string | null = null;
  let mobileImageUrl: string | null = null;
  let targetUrl: string | null = null;
  let htmlContent: string | null = null;

  if (adType === AdvertisementType.IMAGE) {
    const nextImage = input.imageUrl !== undefined ? input.imageUrl : existing?.imageUrl ?? null;
    const nextTarget = input.targetUrl !== undefined ? input.targetUrl : existing?.targetUrl ?? null;
    const nextMobile =
      input.mobileImageUrl !== undefined ? input.mobileImageUrl : existing?.mobileImageUrl ?? null;

    if (!isSafeHttpUrl(nextImage)) {
      throw validationError("imageUrl", "Enter a valid http(s) image URL.");
    }
    if (!isSafeHttpUrl(nextTarget)) {
      throw validationError("targetUrl", "Enter a valid http(s) destination URL.");
    }
    if (nextMobile !== null && nextMobile !== undefined && !isSafeHttpUrl(nextMobile)) {
      throw validationError("mobileImageUrl", "Enter a valid http(s) image URL.");
    }
    imageUrl = nextImage.trim();
    targetUrl = nextTarget.trim();
    mobileImageUrl = nextMobile && isSafeHttpUrl(nextMobile) ? nextMobile.trim() : null;
  } else {
    const rawHtml = input.htmlContent !== undefined ? input.htmlContent : existing?.htmlContent ?? "";
    htmlContent = sanitizeAdHtml(rawHtml ?? "", { openInNewTab, relSponsored });
    if (!htmlContent || stripTagsLength(htmlContent) === 0) {
      throw validationError(
        "htmlContent",
        "HTML advertisement content is required and must contain safe text or images."
      );
    }
  }

  return {
    name,
    advertiserName,
    title,
    description,
    imageUrl,
    mobileImageUrl,
    targetUrl,
    htmlContent,
    placement,
    adType,
    status,
    displayOrder,
    startDate,
    endDate,
    openInNewTab,
    relSponsored,
  };
}

function stripTagsLength(html: string): number {
  const textLength = plainText(html).replace(/\s+/g, "").length;
  if (textLength > 0) return textLength;
  // Image-only HTML ads are valid creatives.
  return /<img\b[^>]*\bsrc\s*=/i.test(html) ? 1 : 0;
}
