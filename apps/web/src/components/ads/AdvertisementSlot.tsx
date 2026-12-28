import type { AdvertisementPlacement, PublicAdvertisement } from "@/lib/api";
import { buildAdvertisementRel } from "@/lib/advertisements";

interface AdvertisementSlotProps {
  placement: AdvertisementPlacement;
  ads?: PublicAdvertisement[] | null;
  className?: string;
  variant?: "horizontal" | "sidebar";
  label?: string;
}

function isDisplayable(ad: PublicAdvertisement): boolean {
  if (ad.adType === "HTML") return Boolean(ad.htmlContent);
  return Boolean(ad.imageUrl && ad.targetUrl);
}

/**
 * Database-backed, responsive advertisement slot.
 * Renders nothing when a placement has no eligible ads so empty slots never
 * leave placeholder boxes or extra spacing behind.
 */
export default function AdvertisementSlot({
  placement,
  ads,
  className,
  variant = "horizontal",
  label = "Advertisement",
}: AdvertisementSlotProps) {
  const list = (ads ?? []).filter(isDisplayable);
  if (list.length === 0) return null;

  return (
    <aside
      className={["ad-slot", "ad-slot--db", `ad-slot--${variant}`, className].filter(Boolean).join(" ")}
      data-ad-placement={placement}
      aria-label="Advertisement"
    >
      <div className="ad-slot__list">
        {list.map((ad) => {
          const meta = (
            <div className="ad-slot__meta">
              <span className="ad-slot__label">{label}</span>
              {ad.relSponsored ? <span className="ad-slot__sponsored">Sponsored</span> : null}
              <span className="ad-slot__advertiser" title={ad.advertiserName}>
                {ad.advertiserName}
              </span>
            </div>
          );

          if (ad.adType === "HTML") {
            if (!ad.htmlContent) return null;
            return (
              <div key={ad.id} className="ad-slot__card ad-slot__card--html" data-ad-id={ad.id}>
                {meta}
                <div
                  className="ad-slot__html"
                  // HTML is sanitized server-side with a strict tag/attribute allowlist.
                  dangerouslySetInnerHTML={{ __html: ad.htmlContent }}
                />
              </div>
            );
          }

          if (!ad.imageUrl || !ad.targetUrl) return null;
          const rel = buildAdvertisementRel(ad.openInNewTab, ad.relSponsored);
          return (
            <div key={ad.id} className="ad-slot__card" data-ad-id={ad.id}>
              {meta}
              <a
                className="ad-slot__link"
                href={ad.targetUrl}
                target={ad.openInNewTab ? "_blank" : undefined}
                rel={rel}
              >
                <span className="ad-slot__media">
                  <picture>
                    {ad.mobileImageUrl ? (
                      <source media="(max-width: 640px)" srcSet={ad.mobileImageUrl} />
                    ) : null}
                    <img
                      className="ad-slot__image"
                      src={ad.imageUrl}
                      alt={ad.title || `${ad.advertiserName} advertisement`}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                    />
                  </picture>
                </span>
                {ad.title || ad.description ? (
                  <span className="ad-slot__body">
                    {ad.title ? <span className="ad-slot__title">{ad.title}</span> : null}
                    {ad.description ? (
                      <span className="ad-slot__description">{ad.description}</span>
                    ) : null}
                  </span>
                ) : null}
              </a>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
