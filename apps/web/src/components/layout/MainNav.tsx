"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";

import type { Category } from "@/lib/api";

interface MainNavProps {
  categories: Category[];
}

const MOBILE_NAV_QUERY = "(max-width: 1279px)";

interface DropdownPosition {
  top: number;
  left: number;
}

export default function MainNav({ categories }: MainNavProps) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const [dropdownPosition, setDropdownPosition] = useState<DropdownPosition | null>(null);
  const navRef = useRef<HTMLElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const activeCategories = categories.filter((category) => category.isActive);
  const categoryIds = new Set(activeCategories.map((category) => category.id));
  const visibleCategories = activeCategories.filter(
    (category) => !category.parentId || categoryIds.has(category.parentId)
  );
  const parentIds = new Set(
    visibleCategories
      .map((category) => category.parentId)
      .filter((parentId): parentId is string => Boolean(parentId))
  );
  const roots = visibleCategories.filter(
    (category) => !category.parentId || !parentIds.has(category.parentId)
  );
  const childrenByParent = new Map<string, Category[]>();

  for (const category of visibleCategories) {
    if (!category.parentId || !parentIds.has(category.parentId)) continue;
    const siblings = childrenByParent.get(category.parentId) ?? [];
    siblings.push(category);
    childrenByParent.set(category.parentId, siblings);
  }

  const closeDropdown = useCallback((returnFocus = false) => {
    const trigger = triggerRef.current;
    setActiveDropdown(null);
    setDropdownPosition(null);
    triggerRef.current = null;
    if (returnFocus) trigger?.focus();
  }, []);

  const closeMenus = useCallback(() => {
    setMenuOpen(false);
    closeDropdown();
  }, [closeDropdown]);

  function isRouteActive(href: string) {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  function openDropdown(slug: string, trigger: HTMLButtonElement) {
    const rect = trigger.getBoundingClientRect();
    triggerRef.current = trigger;
    setDropdownPosition({ top: rect.bottom + 8, left: rect.left });
    setActiveDropdown(slug);
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;

      if (activeDropdown) {
        event.stopPropagation();
        closeDropdown(true);
        return;
      }

      if (menuOpen) {
        setMenuOpen(false);
        toggleRef.current?.focus();
      }
    }

    function onPointerDown(event: PointerEvent) {
      if (!navRef.current?.contains(event.target as Node)) {
        setMenuOpen(false);
        closeDropdown();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [menuOpen, activeDropdown, closeDropdown]);

  // Browser back/forward should not leave a menu open on the next page.
  useEffect(() => {
    function onPopState() {
      setMenuOpen(false);
      setActiveDropdown(null);
      setDropdownPosition(null);
      triggerRef.current = null;
    }

    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  // Keep the page still while the mobile navigation panel is open.
  useEffect(() => {
    if (!menuOpen || typeof window === "undefined") return;
    if (!window.matchMedia(MOBILE_NAV_QUERY).matches) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [menuOpen]);

  // Switching up to desktop should never leave the mobile panel or scroll lock behind.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const mediaQuery = window.matchMedia(MOBILE_NAV_QUERY);

    function onChange(event: MediaQueryListEvent) {
      if (event.matches) return;
      setMenuOpen(false);
      setActiveDropdown(null);
      setDropdownPosition(null);
      triggerRef.current = null;
    }

    mediaQuery.addEventListener("change", onChange);
    return () => mediaQuery.removeEventListener("change", onChange);
  }, []);

  // Fixed-position category dropdowns close on page movement instead of drifting.
  useEffect(() => {
    if (!activeDropdown) return;

    function closeOnMove() {
      setActiveDropdown(null);
      setDropdownPosition(null);
      triggerRef.current = null;
    }

    window.addEventListener("scroll", closeOnMove, { passive: true });
    window.addEventListener("resize", closeOnMove);
    return () => {
      window.removeEventListener("scroll", closeOnMove);
      window.removeEventListener("resize", closeOnMove);
    };
  }, [activeDropdown]);

  // Keep the active category visible when the desktop bar has to scroll.
  useEffect(() => {
    if (menuOpen) return;
    const frame = requestAnimationFrame(() => {
      const panel = panelRef.current;
      if (!panel || panel.scrollWidth <= panel.clientWidth + 1) return;

      const active = panel.querySelector<HTMLElement>(
        '.site-nav__list > li > a[aria-current="page"], .site-nav__list > li > .site-nav__item--menu > .site-nav__trigger[data-active="true"]'
      );
      if (!active) return;

      const panelRect = panel.getBoundingClientRect();
      const activeRect = active.getBoundingClientRect();
      const target =
        panel.scrollLeft +
        activeRect.left -
        panelRect.left -
        (panel.clientWidth - activeRect.width) / 2;
      panel.scrollTo({ left: Math.max(0, target), behavior: "auto" });
    });

    return () => cancelAnimationFrame(frame);
  }, [pathname, menuOpen]);

  return (
    <nav ref={navRef} className="site-nav js-nav-ready" aria-label="Primary navigation">
      <div className="container">
        <div className="site-nav__inner">
          <button
            ref={toggleRef}
            className="nav-toggle"
            type="button"
            aria-expanded={menuOpen}
            aria-controls="primary-menu"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            onClick={() => {
              setMenuOpen((open) => !open);
              closeDropdown();
            }}
          >
            <span className="nav-toggle__bars" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
          </button>

          <div
            ref={panelRef}
            id="primary-menu"
            className={`site-nav__panel ${menuOpen ? "is-open" : ""}`}
            onScroll={() => {
              if (activeDropdown) closeDropdown();
            }}
          >
            <ul className="site-nav__list">
              <li>
                <Link
                  href="/"
                  aria-current={isRouteActive("/") ? "page" : undefined}
                  onClick={closeMenus}
                >
                  Home
                </Link>
              </li>
              <li>
                <Link
                  href="/latest"
                  aria-current={isRouteActive("/latest") ? "page" : undefined}
                  onClick={closeMenus}
                >
                  Latest
                </Link>
              </li>
              <li>
                <Link
                  href="/featured"
                  aria-current={isRouteActive("/featured") ? "page" : undefined}
                  onClick={closeMenus}
                >
                  Featured
                </Link>
              </li>

              {roots.map((root, index) => {
                const children = childrenByParent.get(root.id) ?? [];
                const href = `/${root.slug}`;
                const rootActive = isRouteActive(href);
                const sectionActive =
                  rootActive || children.some((child) => isRouteActive(`/${child.slug}`));

                if (children.length === 0) {
                  return (
                    <li key={root.id}>
                      <Link
                        href={href}
                        aria-current={rootActive ? "page" : undefined}
                        onClick={closeMenus}
                      >
                        {root.name}
                      </Link>
                    </li>
                  );
                }

                const isOpen = activeDropdown === root.slug;
                const menuId = `category-menu-${index}`;

                return (
                  <li
                    key={root.id}
                    className={`site-nav__item--menu ${isOpen ? "is-open" : ""}`}
                  >
                    <button
                      type="button"
                      className="site-nav__trigger"
                      data-active={sectionActive ? "true" : undefined}
                      aria-haspopup="true"
                      aria-expanded={isOpen}
                      aria-controls={menuId}
                      aria-current={rootActive ? "page" : undefined}
                      onClick={(event) => {
                        if (isOpen) closeDropdown();
                        else openDropdown(root.slug, event.currentTarget);
                      }}
                      onKeyDown={(event) => {
                        if (event.key !== "ArrowDown") return;
                        event.preventDefault();
                        if (!isOpen) openDropdown(root.slug, event.currentTarget);
                        requestAnimationFrame(() => {
                          document
                            .getElementById(menuId)
                            ?.querySelector<HTMLAnchorElement>("a")
                            ?.focus();
                        });
                      }}
                    >
                      {root.name}
                      <svg
                        className="site-nav__chevron"
                        viewBox="0 0 20 20"
                        aria-hidden="true"
                      >
                        <path
                          d="m5 8 5 5 5-5"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </button>

                    <div
                      id={menuId}
                      className="nav-dropdown nav-dropdown--compact"
                      hidden={!isOpen}
                      style={
                        dropdownPosition
                          ? ({
                              "--nav-dropdown-top": `${dropdownPosition.top}px`,
                              "--nav-dropdown-left": `${dropdownPosition.left}px`,
                            } as CSSProperties)
                          : undefined
                      }
                    >
                      <div className="nav-dropdown__inner">
                        <Link
                          href={href}
                          className="nav-dropdown__all"
                          onClick={closeMenus}
                        >
                          All {root.name}
                          <span aria-hidden="true">→</span>
                        </Link>
                        <ul className="nav-dropdown__list">
                          {children.map((child) => (
                            <li key={child.id}>
                              <Link
                                href={`/${child.slug}`}
                                className="nav-dropdown__link"
                                aria-current={
                                  isRouteActive(`/${child.slug}`) ? "page" : undefined
                                }
                                onClick={closeMenus}
                              >
                                <span>{child.name}</span>
                                {typeof child.articleCount === "number" &&
                                  child.articleCount > 0 && (
                                    <span className="nav-dropdown__count">
                                      {child.articleCount}
                                    </span>
                                  )}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <form
            method="get"
            action="/search"
            className="form-inline site-search"
            role="search"
            onSubmit={closeMenus}
          >
            <label htmlFor="search" className="sr-only">
              Search articles
            </label>
            <span className="site-search__icon" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                width="16"
                height="16"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
            </span>
            <input
              className="site-search__input"
              type="search"
              id="search"
              name="q"
              placeholder="Search stories..."
              enterKeyHint="search"
              autoComplete="off"
            />
            <button type="submit" className="site-search__submit" aria-label="Search">
              <svg
                viewBox="0 0 24 24"
                width="16"
                height="16"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </button>
          </form>
        </div>
      </div>
    </nav>
  );
}
