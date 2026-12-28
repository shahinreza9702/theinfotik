"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  Bell,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  FolderTree,
  Globe,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu as MenuIcon,
  MessageSquare,
  Moon,
  Newspaper,
  ScrollText,
  Settings,
  ShieldAlert,
  Sun,
  Tags,
  UserRound,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { Toaster } from "sonner";
import { AdminUserContext } from "@/components/admin/admin-context";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { apiFetch, getMe, initials, logout, NotificationsPayload, Role, User } from "@/lib/api";
import { cn } from "@/lib/utils";

type Section = "Overview" | "Content" | "Community" | "System";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  roles: Role[];
  section: Section;
}

const STAFF_ROLES: Role[] = ["SUPER_ADMIN", "ADMIN", "EDITOR", "AUTHOR", "MODERATOR"];

const NAV: NavItem[] = [
  {
    href: "/admin/dashboard",
    label: "Dashboard",
    icon: LayoutDashboard,
    roles: ["SUPER_ADMIN", "ADMIN", "EDITOR", "MODERATOR"],
    section: "Overview",
  },
  {
    href: "/admin/articles",
    label: "Articles",
    icon: Newspaper,
    roles: ["SUPER_ADMIN", "ADMIN", "EDITOR", "AUTHOR"],
    section: "Content",
  },
  {
    href: "/admin/categories",
    label: "Categories",
    icon: FolderTree,
    roles: ["SUPER_ADMIN", "ADMIN"],
    section: "Content",
  },
  {
    href: "/admin/homepage-sections",
    label: "Homepage sections",
    icon: LayoutDashboard,
    roles: ["SUPER_ADMIN", "ADMIN"],
    section: "Content",
  },
  {
    href: "/admin/advertisements",
    label: "Advertisements",
    icon: Megaphone,
    roles: ["SUPER_ADMIN", "ADMIN"],
    section: "Content",
  },
  {
    href: "/admin/tags",
    label: "Tags",
    icon: Tags,
    roles: ["SUPER_ADMIN", "ADMIN", "EDITOR"],
    section: "Content",
  },
  {
    href: "/admin/media",
    label: "Media",
    icon: ImageIcon,
    roles: ["SUPER_ADMIN", "ADMIN", "EDITOR", "AUTHOR"],
    section: "Content",
  },
  {
    href: "/admin/comments",
    label: "Comments",
    icon: MessageSquare,
    roles: ["SUPER_ADMIN", "ADMIN", "MODERATOR"],
    section: "Community",
  },
  {
    href: "/admin/notifications",
    label: "Notifications",
    icon: Bell,
    roles: STAFF_ROLES,
    section: "Community",
  },
  {
    href: "/admin/users",
    label: "Users",
    icon: Users,
    roles: ["SUPER_ADMIN", "ADMIN"],
    section: "System",
  },
  {
    href: "/admin/audit-logs",
    label: "Audit Logs",
    icon: ScrollText,
    roles: ["SUPER_ADMIN", "ADMIN"],
    section: "System",
  },
  {
    href: "/admin/settings",
    label: "Settings",
    icon: Settings,
    roles: ["SUPER_ADMIN", "ADMIN"],
    section: "System",
  },
];

const SECTION_ORDER: Section[] = ["Overview", "Content", "Community", "System"];

const ROUTE_LABELS: Record<string, string> = {
  dashboard: "Dashboard",
  articles: "Articles",
  categories: "Categories",
  "homepage-sections": "Homepage sections",
  advertisements: "Advertisements",
  tags: "Tags",
  media: "Media Library",
  comments: "Comments",
  users: "Users",
  notifications: "Notifications",
  "audit-logs": "Audit Logs",
  settings: "Settings",
};

function homeForRole(role: Role): string {
  if (role === "AUTHOR") return "/admin/articles";
  if (role === "MODERATOR") return "/admin/comments";
  return "/admin/dashboard";
}

function navItemForPath(pathname: string): NavItem | undefined {
  return NAV.find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`));
}

function singularForGroup(group: string): string {
  switch (group) {
    case "articles":
      return "Article";
    case "categories":
      return "Category";
    case "homepage-sections":
      return "Homepage section";
    case "advertisements":
      return "Advertisement";
    case "tags":
      return "Tag";
    default:
      return "User";
  }
}

function buildBreadcrumbs(pathname: string): { label: string; href?: string }[] {
  const parts = pathname.split("/").filter(Boolean);
  const crumbs: { label: string; href?: string }[] = [{ label: "Admin", href: "/admin/dashboard" }];
  let group = "";
  for (let i = 1; i < parts.length; i += 1) {
    const part = parts[i];
    if (ROUTE_LABELS[part]) {
      group = part;
      crumbs.push({ label: ROUTE_LABELS[part], href: `/admin/${part}` });
    } else if (part === "new") {
      crumbs.push({ label: `New ${singularForGroup(group)}` });
    } else if (part === "edit") {
      crumbs.push({ label: `Edit ${singularForGroup(group)}` });
    } else if (part === "preview") {
      crumbs.push({ label: "Preview" });
    } else if (!/^[a-f0-9]{24}$/i.test(part)) {
      crumbs.push({ label: part.replace(/-/g, " ") });
    }
  }
  return crumbs;
}

function SidebarNav({
  items,
  pathname,
  onNavigate,
}: {
  items: NavItem[];
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4 admin-scrollbar" aria-label="Admin navigation">
      {SECTION_ORDER.map((section) => {
        const sectionItems = items.filter((item) => item.section === section);
        if (sectionItems.length === 0) return null;
        return (
          <div key={section}>
            <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
              {section}
            </p>
            <div className="space-y-0.5">
              {sectionItems.map((item) => {
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                      active
                        ? "bg-sidebar-accent text-primary"
                        : "text-sidebar-foreground hover:bg-muted hover:text-foreground"
                    )}
                  >
                    {active && (
                      <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-primary" />
                    )}
                    <Icon className={cn("h-[18px] w-[18px] shrink-0", active ? "text-primary" : "text-muted-foreground group-hover:text-foreground")} />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        );
      })}
    </nav>
  );
}

function Brand({ href }: { href: string }) {
  return (
    <Link href={href} className="flex items-center gap-3 px-5 py-5">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-600/20">
        <Newspaper className="h-[18px] w-[18px]" />
      </span>
      <span className="flex flex-col leading-tight">
        <span className="text-[15px] font-bold tracking-tight text-foreground">TheInfoTik</span>
        <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Editorial Desk</span>
      </span>
    </Link>
  );
}

function SidebarFooter() {
  return (
    <div className="mt-auto space-y-0.5 border-t border-sidebar-border px-3 py-3">
      <Link
        href="/"
        target="_blank"
        className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-sidebar-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        <Globe className="h-4 w-4 text-muted-foreground" />
        View public site
        <ExternalLink className="ml-auto h-3.5 w-3.5 text-muted-foreground" />
      </Link>
      <Link
        href="/account"
        className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-sidebar-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        <UserRound className="h-4 w-4 text-muted-foreground" />
        My account
      </Link>
    </div>
  );
}

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "denied" | "error">("loading");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [theme, setTheme] = useState<"light" | "dark">("light");

  const isLoginRoute = pathname === "/admin/login";

  useEffect(() => {
    const stored = window.localStorage.getItem("theinfotik-admin-theme");
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const nextTheme = stored === "dark" || (!stored && prefersDark) ? "dark" : "light";
    const timer = window.setTimeout(() => setTheme(nextTheme), 0);
    return () => window.clearTimeout(timer);
  }, []);

  const loadSession = useCallback(() => {
    let active = true;
    setState("loading");
    getMe()
      .then((me) => {
        if (!active) return;
        if (!me) {
          router.replace(`/login?next=${encodeURIComponent(pathname || "/admin/dashboard")}`);
          return;
        }
        if (!STAFF_ROLES.includes(me.role)) {
          setUser(me);
          setState("denied");
          return;
        }
        setUser(me);
        setState("ready");
      })
      .catch(() => {
        if (!active) return;
        setState("error");
      });
    return () => {
      active = false;
    };
  }, [pathname, router]);

  useEffect(() => {
    if (isLoginRoute) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    return loadSession();
  }, [isLoginRoute, loadSession]);

  const currentItem = navItemForPath(pathname);
  const routeAllowed = Boolean(user && (!currentItem || currentItem.roles.includes(user.role)));

  useEffect(() => {
    if (isLoginRoute || state !== "ready" || !user) return;
    if (!routeAllowed) {
      router.replace(homeForRole(user.role));
    }
  }, [isLoginRoute, routeAllowed, router, state, user]);

  useEffect(() => {
    if (state !== "ready" || !user) return;
    let active = true;
    const loadUnread = () => {
      apiFetch<NotificationsPayload>("/notifications")
        .then((payload) => {
          if (active) setUnreadCount(payload.data.unreadCount);
        })
        .catch(() => undefined);
    };
    loadUnread();
    const interval = window.setInterval(loadUnread, 60_000);
    const onRefresh = () => loadUnread();
    window.addEventListener("notifications:refresh", onRefresh);
    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener("notifications:refresh", onRefresh);
    };
  }, [state, user]);

  useEffect(() => {
    const timer = window.setTimeout(() => setMobileOpen(false), 0);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  if (isLoginRoute) return <>{children}</>;

  if (state === "loading") {
    return (
      <div className="admin-root">
        <div className="flex min-h-screen">
          <aside className="hidden w-64 shrink-0 flex-col gap-4 border-r border-sidebar-border bg-sidebar p-4 lg:flex">
            <div className="flex items-center gap-3 px-2 py-2">
              <Skeleton className="h-9 w-9 rounded-xl" />
              <div className="space-y-1.5">
                <Skeleton className="h-3.5 w-20" />
                <Skeleton className="h-2.5 w-24" />
              </div>
            </div>
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-9 w-full" />
            ))}
          </aside>
          <div className="flex flex-1 flex-col">
            <div className="flex h-16 items-center gap-3 border-b border-border px-6">
              <Skeleton className="h-4 w-36" />
            </div>
            <div className="grid gap-4 p-6 sm:grid-cols-2 xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <Skeleton key={i} className={i < 4 ? "h-32" : "h-72 sm:col-span-2"} />
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (state === "error") {
    return (
      <div className="admin-root grid min-h-screen place-items-center p-6">
        <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 text-center shadow-sm">
          <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-full bg-destructive/10 text-destructive">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="text-lg font-semibold">Admin panel unavailable</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            We could not verify your session with the API. Make sure the API server is running, then try again.
          </p>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Button onClick={() => loadSession()}>Try again</Button>
            <Button variant="outline" onClick={() => router.push("/login?next=/admin/dashboard")}>
              Sign in again
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (state === "denied" || !user) {
    return (
      <div className="admin-root grid min-h-screen place-items-center p-6">
        <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 text-center shadow-sm">
          <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-full bg-destructive/10 text-destructive">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="text-lg font-semibold">Access denied</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Your account does not have permission to access the admin panel.
          </p>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Button asChild>
              <Link href="/account">Go to my account</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/">Back to site</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const items = NAV.filter((item) => item.roles.includes(user.role));
  const breadcrumbs = buildBreadcrumbs(pathname);

  async function handleLogout() {
    await logout().catch(() => undefined);
    router.push("/login");
    router.refresh();
  }

  function toggleTheme() {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    window.localStorage.setItem("theinfotik-admin-theme", next);
  }

  if (!routeAllowed) {
    return (
      <div className="admin-root grid min-h-screen place-items-center p-6">
        <div className="flex flex-col items-center gap-3 text-sm text-muted-foreground">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          Redirecting…
        </div>
      </div>
    );
  }

  return (
    <AdminUserContext.Provider value={user}>
      <div className={cn("admin-root", theme === "dark" && "dark")}>
        <div className="flex min-h-screen">
          <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-sidebar-border bg-sidebar lg:flex">
            <Brand href={homeForRole(user.role)} />
            <SidebarNav items={items} pathname={pathname} />
            <SidebarFooter />
          </aside>

          <div className="flex min-h-screen min-w-0 flex-1 flex-col lg:pl-64">
            <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-border bg-background/85 px-4 backdrop-blur-md sm:px-6 lg:px-8">
              <Button
                variant="ghost"
                size="icon"
                className="lg:hidden"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation"
              >
                <MenuIcon className="h-5 w-5" />
              </Button>

              <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
                <ol className="flex items-center gap-1.5 overflow-hidden text-sm">
                  {breadcrumbs.map((crumb, index) => {
                    const isLast = index === breadcrumbs.length - 1;
                    return (
                      <li key={`${crumb.label}-${index}`} className="flex min-w-0 items-center gap-1.5">
                        {index > 0 && <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />}
                        {crumb.href && !isLast ? (
                          <Link
                            href={crumb.href}
                            className="truncate text-muted-foreground transition-colors hover:text-foreground"
                          >
                            {crumb.label}
                          </Link>
                        ) : (
                          <span className={cn("truncate", isLast ? "font-semibold text-foreground" : "text-muted-foreground")}>
                            {crumb.label}
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </nav>

              <div className="flex shrink-0 items-center gap-1 sm:gap-2">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={toggleTheme}
                  aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
                  title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
                >
                  {theme === "dark" ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
                </Button>

                <Link
                  href="/admin/notifications"
                  aria-label={unreadCount > 0 ? `${unreadCount} unread notifications` : "Notifications"}
                  className="relative inline-flex h-10 w-10 items-center justify-center rounded-lg text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                >
                  <Bell className="h-[18px] w-[18px]" />
                  {unreadCount > 0 && (
                    <span className="absolute right-1.5 top-1.5 grid min-h-4 min-w-4 place-items-center rounded-full bg-destructive px-1 text-[10px] font-bold leading-none text-white ring-2 ring-background">
                      {unreadCount > 99 ? "99+" : unreadCount}
                    </span>
                  )}
                </Link>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className="ml-0.5 flex items-center gap-2 rounded-full border border-border bg-card py-1 pl-1 pr-2 text-left shadow-sm transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      aria-label="Open profile menu"
                    >
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 text-xs font-bold text-white">
                        {initials(user.name) || "U"}
                      </span>
                      <span className="hidden min-w-0 flex-col leading-tight md:flex">
                        <span className="max-w-[130px] truncate text-xs font-semibold text-foreground">{user.name}</span>
                        <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                          {user.role.replace("_", " ")}
                        </span>
                      </span>
                      <ChevronDown className="hidden h-3.5 w-3.5 text-muted-foreground md:block" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-60">
                    <DropdownMenuLabel className="space-y-0.5 font-normal">
                      <p className="text-sm font-semibold text-foreground">{user.name}</p>
                      <p className="truncate text-xs font-normal text-muted-foreground">{user.email || `@${user.username}`}</p>
                      <p className="pt-1 text-[10px] font-semibold uppercase tracking-wider text-primary">
                        {user.role.replace("_", " ")}
                      </p>
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild>
                      <Link href="/account">
                        <UserRound />
                        My account
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href="/">
                        <Globe />
                        View site
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onSelect={() => void handleLogout()}
                      className="text-destructive focus:bg-destructive/10 focus:text-destructive"
                    >
                      <LogOut />
                      Sign out
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </header>

            <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
              {children}
            </main>
          </div>
        </div>

        <Dialog open={mobileOpen} onOpenChange={setMobileOpen}>
          <DialogContent
            hideClose
            aria-describedby={undefined}
            className="left-0 top-0 flex h-full max-h-none w-[280px] max-w-[86vw] translate-x-0 translate-y-0 flex-col gap-0 rounded-none border-0 border-r border-sidebar-border bg-sidebar p-0 shadow-2xl lg:hidden"
          >
            <div className="flex items-center justify-between border-b border-sidebar-border pr-2">
              <Brand href={homeForRole(user.role)} />
              <Button variant="ghost" size="icon-sm" onClick={() => setMobileOpen(false)} aria-label="Close navigation">
                <X className="h-4 w-4" />
              </Button>
            </div>
            <SidebarNav items={items} pathname={pathname} onNavigate={() => setMobileOpen(false)} />
            <SidebarFooter />
          </DialogContent>
        </Dialog>

        <Toaster theme={theme} position="top-right" richColors closeButton />
      </div>
    </AdminUserContext.Provider>
  );
}
