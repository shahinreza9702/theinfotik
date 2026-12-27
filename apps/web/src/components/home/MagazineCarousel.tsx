"use client";

import Image from "next/image";
import Link from "next/link";
import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ArticleListItem, readingTime, timeAgo } from "@/lib/api";

const AUTOPLAY_INTERVAL_MS = 6000;
const SWIPE_THRESHOLD_PX = 40;

const noopSubscribe = () => () => {};

function subscribeReducedMotion(callback: () => void) {
  const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  mediaQuery.addEventListener("change", callback);
  return () => mediaQuery.removeEventListener("change", callback);
}

function getReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function getReducedMotionServer() {
  return false;
}

function getClientReady() {
  return true;
}

function getServerReady() {
  return false;
}

interface MagazineCarouselProps {
  articles: ArticleListItem[];
}

export default function MagazineCarousel({ articles }: MagazineCarouselProps) {
  const count = articles.length;
  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  // The controls only take over after hydration; the server markup keeps the
  // no-JS swipeable fallback styling until then.
  const ready = useSyncExternalStore(noopSubscribe, getClientReady, getServerReady);
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotion,
    getReducedMotionServer
  );

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const suppressClickRef = useRef(false);
  const suppressTimerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (suppressTimerRef.current) window.clearTimeout(suppressTimerRef.current);
    },
    []
  );

  const activeIndex = count > 0 ? Math.min(index, count - 1) : 0;
  const activeArticle = count > 0 ? articles[activeIndex] : null;
  const isAutoPlaying = ready && count > 1 && !reducedMotion && !hovered && !userPaused;

  useEffect(() => {
    if (!isAutoPlaying) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      setIndex((current) => (current + 1) % count);
    }, AUTOPLAY_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [count, isAutoPlaying]);

  if (count === 0 || !activeArticle) return null;

  function goTo(nextIndex: number, manual = false) {
    if (count < 2) return;
    const normalized = ((nextIndex % count) + count) % count;
    setIndex(normalized);
    if (manual) setUserPaused(true);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (count < 2 || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    goTo(activeIndex + (event.key === "ArrowRight" ? 1 : -1), true);
  }

  function handleTouchStart(event: React.TouchEvent<HTMLDivElement>) {
    if (count < 2) return;
    const touch = event.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  }

  function handleTouchEnd(event: React.TouchEvent<HTMLDivElement>) {
    if (count < 2 || !touchStartRef.current) return;
    const touch = event.changedTouches[0];
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!touch) return;

    const deltaX = start.x - touch.clientX;
    const deltaY = start.y - touch.clientY;
    if (Math.abs(deltaX) < SWIPE_THRESHOLD_PX || Math.abs(deltaX) < Math.abs(deltaY)) return;

    goTo(activeIndex + (deltaX > 0 ? 1 : -1), true);
    suppressClickRef.current = true;
    if (suppressTimerRef.current) window.clearTimeout(suppressTimerRef.current);
    suppressTimerRef.current = window.setTimeout(() => {
      suppressClickRef.current = false;
    }, 350);
  }

  function handleClickCapture(event: React.MouseEvent<HTMLDivElement>) {
    if (!suppressClickRef.current) return;
    event.preventDefault();
    event.stopPropagation();
    suppressClickRef.current = false;
  }

  const showDots = count <= 5;

  return (
    <div
      className={`slider${ready ? " js-slider-ready" : ""}${count === 1 ? " slider--single" : ""}`}
      role="region"
      aria-roledescription="carousel"
      aria-label="From the Magazine"
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") setHovered(true);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse") setHovered(false);
      }}
      onKeyDown={handleKeyDown}
    >
      <div
        className="slider__viewport"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onClickCapture={handleClickCapture}
      >
        <div
          className="slider__track"
          style={{ transform: `translate3d(-${activeIndex * 100}%, 0, 0)` }}
        >
          {articles.map((article, slideIndex) => {
            const isActive = slideIndex === activeIndex;
            const publishedAt = article.publishedAt ?? article.createdAt;
            const imageSrc = article.imageUrl || article.coverImage?.url;

            return (
              <article
                key={article.id}
                className="slider__slide media-card"
                role="group"
                aria-roledescription="slide"
                aria-label={`${slideIndex + 1} of ${count}`}
                aria-hidden={!isActive}
              >
                <Link
                  className="media-card__link"
                  href={`/${article.slug}`}
                  tabIndex={isActive ? undefined : -1}
                >
                  {imageSrc ? (
                    <Image
                      src={imageSrc}
                      alt={article.imageAlt || article.title}
                      fill
                      sizes="(max-width: 768px) 100vw, (max-width: 1024px) 100vw, 36vw"
                    />
                  ) : (
                    <div
                      className="slider__placeholder"
                      role="img"
                      aria-label={article.imageAlt || article.title}
                    >
                      <Image src="/file.svg" alt="" aria-hidden="true" width={56} height={56} />
                      <span className="slider__placeholder-label">{article.category.name}</span>
                    </div>
                  )}

                  <div className="media-card__body">
                    <div className="slider__kicker">
                      <span className="meta slider__meta">{article.category.name}</span>
                      {article.isBreaking && <span className="badge--breaking">Breaking</span>}
                    </div>
                    <h3 className="media-card__title u-clamp-2">{article.title}</h3>
                    {article.excerpt && (
                      <p className="media-card__summary u-clamp-2">{article.excerpt}</p>
                    )}
                    <div className="article-meta">
                      <time
                        className="article-meta__item"
                        dateTime={article.publishedAt ?? undefined}
                      >
                        {timeAgo(publishedAt)}
                      </time>
                      <span className="article-meta__item">
                        {readingTime(article.excerpt ?? undefined)} min read
                      </span>
                    </div>
                  </div>
                </Link>
              </article>
            );
          })}
        </div>
      </div>

      <div className="slider__overlay">
        <Link className="btn btn--primary media-cta" href={`/${activeArticle.slug}`}>
          <span>Read Story</span>
          <span className="media-cta__arrow" aria-hidden="true">
            &rarr;
          </span>
        </Link>

        {count > 1 && (
          <div className="slider__controls">
            <button
              type="button"
              className="slider__btn"
              aria-label="Previous magazine story"
              onClick={() => goTo(activeIndex - 1, true)}
            >
              <span aria-hidden="true">&lsaquo;</span>
            </button>

            {showDots ? (
              <div className="slider__dots">
                {articles.map((article, slideIndex) => (
                  <button
                    key={article.id}
                    type="button"
                    className={`slider__dot${slideIndex === activeIndex ? " is-active" : ""}`}
                    aria-label={`Show story ${slideIndex + 1} of ${count}: ${article.title}`}
                    aria-current={slideIndex === activeIndex ? "true" : undefined}
                    onClick={() => goTo(slideIndex, true)}
                  />
                ))}
              </div>
            ) : (
              <span className="slider__counter" aria-hidden="true">
                {activeIndex + 1} / {count}
              </span>
            )}

            <button
              type="button"
              className="slider__btn"
              aria-label="Next magazine story"
              onClick={() => goTo(activeIndex + 1, true)}
            >
              <span aria-hidden="true">&rsaquo;</span>
            </button>
          </div>
        )}
      </div>

      {ready && !reducedMotion && count > 1 && (
        <button
          type="button"
          className="slider__btn slider__pause"
          aria-label={userPaused ? "Resume automatic slideshow" : "Pause automatic slideshow"}
          onClick={() => setUserPaused((paused) => !paused)}
        >
          {userPaused ? (
            <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
              <path fill="currentColor" d="M8 5v14l11-7z" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
              <path fill="currentColor" d="M6 5h4v14H6zm8 0h4v14h-4z" />
            </svg>
          )}
        </button>
      )}

      <p className="sr-only" aria-live={isAutoPlaying ? "off" : "polite"}>
        Slide {activeIndex + 1} of {count}: {activeArticle.title}
      </p>
    </div>
  );
}
