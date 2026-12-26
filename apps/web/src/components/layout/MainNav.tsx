"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import type { Category } from "@/lib/api";

interface MainNavProps {
  categories: Category[];
}

export default function MainNav({ categories }: MainNavProps) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const navRef = useRef<HTMLElement>(null);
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
    triggerRef.current = null;
    if (returnFocus) trigger?.focus();
  }, []);

  function closeMenus() {
    setMenuOpen(false);
    closeDropdown();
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

  function isActive(href: string) {
    if (href === "/") return pathname === "/";
    return pathname === href;
  }

  function openDropdown(slug: string, trigger: HTMLButtonElement) {
    triggerRef.current = trigger;
    setActiveDropdown(slug);
  }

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
            id="primary-menu"
            className={`site-nav__panel ${menuOpen ? "is-open" : ""}`}
          >
            <ul className="site-nav__list">
              <li>
                <Link
                  href="/"
                  aria-current={isActive("/") ? "page" : undefined}
                  onClick={closeMenus}
                >
                  Home
                </Link>
              </li>
              <li>
                <Link
                  href="/latest"
                  aria-current={isActive("/latest") ? "page" : undefined}
                  onClick={closeMenus}
                >
                  Latest
                </Link>
              </li>
              <li>
                <Link
                  href="/featured"
                  aria-current={isActive("/featured") ? "page" : undefined}
                  onClick={closeMenus}
                >
                  Featured
                </Link>
              </li>

              {roots.map((root, index) => {
                const children = childrenByParent.get(root.id) ?? [];
                const href = `/${root.slug}`;

                if (children.length === 0) {
                  return (
                    <li key={root.id}>
                      <Link
                        href={href}
                        aria-current={isActive(href) ? "page" : undefined}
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
                  <li key={root.id} className={`site-nav__item--menu ${isOpen ? "is-open" : ""}`}>
                    <button
                      type="button"
                      className="site-nav__trigger"
                      aria-haspopup="true"
                      aria-expanded={isOpen}
                      aria-controls={menuId}
                      onClick={(event) => {
                        if (isOpen) closeDropdown();
                        else openDropdown(root.slug, event.currentTarget);
                      }}
                      onKeyDown={(event) => {
                        if (event.key !== "ArrowDown") return;
                        event.preventDefault();
                        if (!isOpen) openDropdown(root.slug, event.currentTarget);
                        requestAnimationFrame(() => {
                          document.getElementById(menuId)?.querySelector<HTMLAnchorElement>("a")?.focus();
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
                                aria-current={isActive(`/${child.slug}`) ? "page" : undefined}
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
            className="form-inline"
            role="search"
            onSubmit={closeMenus}
          >
            <label htmlFor="search" className="sr-only">
              Search articles
            </label>
            <input
              className="input"
              type="search"
              id="search"
              name="q"
              placeholder="Search..."
              enterKeyHint="search"
              autoComplete="off"
            />
            <button type="submit" className="btn btn--primary">
              Search
            </button>
          </form>
        </div>
      </div>
    </nav>
  );
}