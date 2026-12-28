/**
 * TheInfoTik API client.
 *
 * Browser code uses NEXT_PUBLIC_API_URL. Server Components use API_URL (or the
 * same public URL) so the Next.js server can talk to the backend directly.
 */

import { siteUrl } from "@/lib/seo";

export { siteUrl };

const BROWSER_API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api").replace(/\/$/, "");
const SERVER_API_URL = (process.env.API_URL || BROWSER_API_URL).replace(/\/$/, "");

function apiBase(): string {
  return typeof window === "undefined" ? SERVER_API_URL : BROWSER_API_URL;
}

export type Role = "SUPER_ADMIN" | "ADMIN" | "EDITOR" | "AUTHOR" | "MODERATOR" | "READER";

export type ArticleStatus =
  | "DRAFT"
  | "PENDING_REVIEW"
  | "APPROVED"
  | "REJECTED"
  | "PUBLISHED"
  | "ARCHIVED";

export interface ApiMeta {
  total?: number;
  page?: number;
  limit?: number;
  totalPages?: number;
  hasNextPage?: boolean;
  hasPrevPage?: boolean;
  [key: string]: unknown;
}

export interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  meta?: ApiMeta;
  error?: { message: string; code?: string; details?: unknown };
}

export interface User {
  id: string;
  name: string;
  username: string;
  email?: string;
  avatarUrl?: string | null;
  bio?: string | null;
  role: Role;
  isActive?: boolean;
  lastLoginAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  parentId?: string | null;
  imageId?: string | null;
  imageUrl?: string | null;
  isActive: boolean;
  sortOrder: number;
  articleCount?: number;
  parent?: { id: string; name: string; slug: string } | null;
  image?: { id: string; url: string; altText?: string | null } | null;
  _count?: { articles: number; children: number };
  createdAt?: string;
  updatedAt?: string;
}

export interface HomepageSection {
  id: string;
  categoryId: string;
  title: string;
  isActive: boolean;
  displayOrder: number;
  articleLimit: number;
  layoutStyle: "grid" | "list" | "lead";
  contentType: "ARTICLE" | "VIDEO" | null;
  createdAt: string;
  updatedAt: string;
  category: Pick<Category, "id" | "name" | "slug" | "description">;
}

export type AdvertisementPlacement =
  | "HOME_TOP"
  | "HOME_MIDDLE"
  | "HOME_BOTTOM"
  | "ARTICLE_TOP"
  | "ARTICLE_INLINE"
  | "ARTICLE_BOTTOM"
  | "ARTICLE_SIDEBAR"
  | "VIDEO_TOP"
  | "VIDEO_BOTTOM"
  | "VIDEO_SIDEBAR";

export type AdvertisementType = "IMAGE" | "HTML";

export type AdvertisementStatus = "ACTIVE" | "INACTIVE" | "SCHEDULED" | "EXPIRED";

export interface PublicAdvertisement {
  id: string;
  placement: AdvertisementPlacement;
  adType: AdvertisementType;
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

export interface AdvertisementAdmin extends Omit<PublicAdvertisement, "htmlContent"> {
  htmlContent: string | null;
  status: AdvertisementStatus;
  effectiveStatus: AdvertisementStatus;
  startDate: string | null;
  endDate: string | null;
  impressionCount: number;
  clickCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdvertisementInputPayload {
  name: string;
  advertiserName: string;
  title?: string | null;
  description?: string | null;
  imageUrl?: string | null;
  mobileImageUrl?: string | null;
  targetUrl?: string | null;
  htmlContent?: string | null;
  placement: AdvertisementPlacement;
  adType: AdvertisementType;
  status?: "ACTIVE" | "INACTIVE" | "SCHEDULED";
  displayOrder?: number;
  startDate?: string | null;
  endDate?: string | null;
  openInNewTab?: boolean;
  relSponsored?: boolean;
}

export type PublicAdvertisementsMap = Partial<Record<AdvertisementPlacement, PublicAdvertisement[]>>;

export interface Tag {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  articleCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface CoverImage {
  id: string;
  url: string;
  alt?: string;
  altText?: string | null;
  width?: number | null;
  height?: number | null;
  fileName?: string;
  mimeType?: string;
  size?: number;
}

export interface ArticleListItem {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  status: ArticleStatus;
  authorId: string;
  reviewerId?: string | null;
  categoryId: string;
  seoTitle?: string | null;
  seoDescription?: string | null;
  canonicalUrl?: string | null;
  isBreaking: boolean;
  isFeatured: boolean;
  isHero: boolean;
  isMagazine: boolean;
  contentType: "ARTICLE" | "VIDEO";
  heroOrder?: number | null;
  featuredOrder?: number | null;
  magazineOrder?: number | null;
  viewCount: number;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  imageUrl: string | null;
  imageAlt: string;
  coverImage: CoverImage | null;
  author: Pick<User, "id" | "name" | "username" | "avatarUrl" | "bio" | "role">;
  reviewer?: Pick<User, "id" | "name" | "username"> | null;
  category: Pick<Category, "id" | "name" | "slug" | "description">;
  tags: Pick<Tag, "id" | "name" | "slug">[];
  _count?: { comments: number; bookmarks: number; views: number };

  // Video fields (populated when contentType === "VIDEO")
  videoUrl?: string | null;
  videoProvider?: string | null;
  videoDuration?: number | null;
  videoTranscript?: string | null;
}

export interface ArticleDetail extends ArticleListItem {
  content: string;
  canonicalSlug?: string;
  redirected?: boolean;
  related?: ArticleListItem[];
  prevArticle?: { slug: string; title: string } | null;
  nextArticle?: { slug: string; title: string } | null;
}

export type CommentStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface Comment {
  id: string;
  articleId: string;
  userId: string;
  parentId?: string | null;
  content: string;
  status: CommentStatus;
  moderatedBy?: string | null;
  createdAt: string;
  updatedAt: string;
  user: Pick<User, "id" | "name" | "username" | "avatarUrl" | "role">;
  moderator?: { id: string; name: string; username: string } | null;
  article?: { id: string; title: string; slug: string };
  repliesCount?: number;
}

export interface MediaItem {
  id: string;
  url: string;
  publicId?: string;
  fileName: string;
  mimeType: string;
  size: number;
  width?: number | null;
  height?: number | null;
  altText?: string | null;
  createdAt: string;
  uploader?: { id: string; name: string; username: string };
}

export interface MediaStatus {
  provider: "imgbb" | "local";
  imgbbConfigured: boolean;
  maxUploadBytes: number;
  allowedMimeTypes: string[];
}

export type NotificationType =
  | "ARTICLE_SUBMITTED"
  | "ARTICLE_APPROVED"
  | "ARTICLE_REJECTED"
  | "ARTICLE_PUBLISHED"
  | "COMMENT_PENDING"
  | "COMMENT_APPROVED"
  | "COMMENT_REJECTED"
  | "SYSTEM";

export interface NotificationItem {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationsPayload {
  notifications: NotificationItem[];
  unreadCount: number;
}

export interface AuditLogItem {
  id: string;
  userId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  oldData: unknown;
  newData: unknown;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
  user?: { id: string; name: string; username: string; role: Role } | null;
}

export interface SiteSettingItem {
  id: string;
  key: string;
  value: string;
  type: "STRING" | "NUMBER" | "BOOLEAN" | "JSON" | "TEXT";
  updatedBy?: string | null;
  updatedAt?: string;
  editor?: { id: string; name: string; username: string } | null;
}

export interface CommentCounts {
  ALL: number;
  PENDING: number;
  APPROVED: number;
  REJECTED: number;
}

export interface AnalyticsOverview {
  totals: {
    articles: number;
    publishedArticles: number;
    users: number;
    media: number;
    pendingComments: number;
    newsletterSubscribers: number;
    totalViews: number;
  };
  articleStatusCounts: Partial<Record<ArticleStatus, number>>;
  views: { today: number; last7Days: number; last30Days: number };
  topArticles: Array<{
    id: string;
    title: string;
    slug: string;
    viewCount: number;
    publishedAt: string | null;
    category?: { name: string; slug: string } | null;
    author?: { name: string; username: string } | null;
  }>;
  topCategories: Array<{ id: string; name: string; slug: string; articleCount: number; views: number }>;
  topAuthors: Array<{ id: string; name: string; username: string; articleCount: number; views: number }>;
  recentAudit: Array<{
    id: string;
    action: string;
    entityType: string;
    entityId: string | null;
    createdAt: string;
    user?: { name: string; username: string } | null;
  }>;
}

export class ApiError extends Error {
  status: number;
  code?: string;
  details?: unknown;

  constructor(message: string, status: number, code?: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function buildQuery(params?: Record<string, string | number | boolean | undefined | null>): string {
  if (!params) return "";
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `?${query}` : "";
}

/** Server-side fetch: returns the full envelope, throws ApiError on failure. */
export async function serverApiFetch<T>(
  path: string,
  options: { cookie?: string; revalidate?: number | false; headers?: Record<string, string> } = {}
): Promise<ApiEnvelope<T>> {
  const headers: Record<string, string> = { Accept: "application/json", ...options.headers };
  if (options.cookie) headers.Cookie = options.cookie;

  let res: Response;
  try {
    res = await fetch(`${SERVER_API_URL}${path}`, {
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new ApiError("Unable to reach the API server. Is it running?", 503, "API_UNREACHABLE");
  }

  let payload: ApiEnvelope<T> | null = null;
  try {
    payload = (await res.json()) as ApiEnvelope<T>;
  } catch {
    // non-JSON response
  }

  if (!res.ok || !payload?.success) {
    throw new ApiError(
      payload?.error?.message || `Request failed (${res.status})`,
      res.status,
      payload?.error?.code,
      payload?.error?.details
    );
  }
  return payload;
}

async function serverApiData<T>(
  path: string,
  options?: { headers?: Record<string, string> }
): Promise<{ data: T; meta?: ApiMeta }> {
  const payload = await serverApiFetch<T>(path, options);
  return { data: payload.data, meta: payload.meta };
}

let csrfTokenCache: string | null = null;

export async function ensureCsrfToken(force = false): Promise<string> {
  if (!force && csrfTokenCache) return csrfTokenCache;
  const res = await fetch(`${apiBase()}/auth/csrf`, {
    credentials: "include",
    cache: "no-store",
  });
  const payload = (await res.json()) as ApiEnvelope<{ csrfToken: string }>;
  if (!res.ok || !payload.success) throw new ApiError("Could not initialize security token", res.status);
  csrfTokenCache = payload.data.csrfToken;
  return csrfTokenCache;
}

/** Browser-side fetch with cookie auth + CSRF handling. */
export async function apiFetch<T>(
  path: string,
  options: {
    method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
    body?: unknown;
    formData?: FormData;
  } = {}
): Promise<ApiEnvelope<T>> {
  const method = options.method || (options.body !== undefined || options.formData ? "POST" : "GET");
  const headers: Record<string, string> = { Accept: "application/json" };
  let requestBody: BodyInit | undefined;

  if (options.formData) {
    requestBody = options.formData;
  } else if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
    requestBody = JSON.stringify(options.body);
  }

  if (method !== "GET") {
    let token = await ensureCsrfToken();
    headers["X-CSRF-Token"] = token;
    const attempt = () =>
      fetch(`${apiBase()}${path}`, { method, headers: { ...headers }, body: requestBody, credentials: "include" });
    let res = await attempt();
    if (res.status === 403) {
      // Token may be stale (e.g. cookie cleared) — refresh once and retry
      const payload = await res.clone().json().catch(() => null);
      if (payload?.error?.code === "CSRF_FAILED") {
        csrfTokenCache = null;
        token = await ensureCsrfToken(true);
        headers["X-CSRF-Token"] = token;
        res = await attempt();
      }
    }
    return parseClientResponse<T>(res);
  }

  const res = await fetch(`${apiBase()}${path}`, { headers, credentials: "include", cache: "no-store" });
  return parseClientResponse<T>(res);
}

async function parseClientResponse<T>(res: Response): Promise<ApiEnvelope<T>> {
  let payload: ApiEnvelope<T> | null = null;
  try {
    payload = (await res.json()) as ApiEnvelope<T>;
  } catch {
    // ignore
  }
  if (!res.ok || !payload?.success) {
    throw new ApiError(
      payload?.error?.message || `Request failed (${res.status})`,
      res.status,
      payload?.error?.code,
      payload?.error?.details
    );
  }
  return payload;
}

export async function clientApi<T>(
  path: string,
  options?: Parameters<typeof apiFetch>[1]
): Promise<T> {
  const payload = await apiFetch<T>(path, options);
  return payload.data;
}

/* ------------------------------------------------------------------ */
/* Auth                                                                */
/* ------------------------------------------------------------------ */

export async function login(identifier: string, password: string): Promise<User> {
  const payload = await apiFetch<{ user: User }>("/auth/login", {
    method: "POST",
    body: { identifier, password },
  });
  return payload.data.user;
}

export async function register(input: {
  name: string;
  username: string;
  email: string;
  password: string;
}): Promise<User> {
  const payload = await apiFetch<{ user: User }>("/auth/register", { method: "POST", body: input });
  return payload.data.user;
}

export async function logout(): Promise<void> {
  await apiFetch("/auth/logout", { method: "POST" });
  csrfTokenCache = null;
}

export async function getMe(): Promise<User | null> {
  try {
    const payload = await apiFetch<{ user: User }>("/auth/me", { method: "GET" });
    return payload.data.user;
  } catch (error) {
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) return null;
    throw error;
  }
}

export async function getServerMe(cookieHeader: string): Promise<User | null> {
  if (!cookieHeader) return null;
  try {
    const payload = await serverApiFetch<{ user: User }>("/auth/me", { cookie: cookieHeader });
    return payload.data.user;
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* Public content                                                      */
/* ------------------------------------------------------------------ */

export async function fetchCategories(includeInactive = false): Promise<Category[]> {
  const query = includeInactive ? "?all=1" : "";
  try {
    const { data } = await serverApiData<Category[]>(`/categories${query}`);
    return data;
  } catch {
    // Client-side callers expect a rejection to render an error state
    if (typeof window !== "undefined") throw new ApiError("Failed to fetch categories", 503);
    return [];
  }
}

export async function getArticles(params?: {
  page?: number;
  limit?: number;
  category?: string;
  tag?: string;
  author?: string;
  q?: string;
  sort?: string;
  status?: string;
  scope?: string;
  mine?: boolean;
  featured?: boolean;
  contentType?: "ARTICLE" | "VIDEO";
  isHero?: boolean;
  isMagazine?: boolean;
}): Promise<{ articles: ArticleListItem[]; meta?: ApiMeta }> {
  const query = buildQuery({
    page: params?.page,
    limit: params?.limit,
    category: params?.category,
    tag: params?.tag,
    author: params?.author,
    q: params?.q,
    sort: params?.sort,
    status: params?.status,
    scope: params?.scope,
    mine: params?.mine ? "true" : undefined,
    featured: params?.featured ? "true" : undefined,
    contentType: params?.contentType,
    isHero: params?.isHero ? "true" : undefined,
    isMagazine: params?.isMagazine ? "true" : undefined,
  });
  const { data, meta } = await serverApiData<ArticleListItem[]>(`/articles${query}`);
  return { articles: data, meta };
}

export async function getArticleBySlug(
  slug: string,
  options: { track?: boolean; viewerHeaders?: Record<string, string> } = {}
): Promise<ArticleDetail | null> {
  try {
    const query = options.track === false ? "?track=0" : "";
    const { data } = await serverApiData<ArticleDetail>(
      `/articles/${encodeURIComponent(slug)}${query}`,
      options.viewerHeaders ? { headers: options.viewerHeaders } : undefined
    );
    return data;
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 422)) return null;
    throw error;
  }
}

export async function getCategoryBySlug(
  slug: string,
  params?: { page?: number; limit?: number; sort?: string }
): Promise<{ category: Category; articles: ArticleListItem[]; meta?: ApiMeta } | null> {
  try {
    const query = buildQuery({ page: params?.page, limit: params?.limit, sort: params?.sort });
    const { data, meta } = await serverApiData<{ category: Category; articles: ArticleListItem[] }>(
      `/categories/${encodeURIComponent(slug)}${query}`
    );
    return { ...data, meta };
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

export async function getTagBySlug(
  slug: string,
  params?: { page?: number; limit?: number; sort?: string }
): Promise<{ tag: Tag; articles: ArticleListItem[]; meta?: ApiMeta } | null> {
  try {
    const query = buildQuery({ page: params?.page, limit: params?.limit, sort: params?.sort });
    const { data, meta } = await serverApiData<{ tag: Tag; articles: ArticleListItem[] }>(
      `/tags/${encodeURIComponent(slug)}${query}`
    );
    return { ...data, meta };
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

export async function getAuthorByUsername(
  username: string,
  params?: { page?: number; limit?: number; sort?: string }
): Promise<{ author: User; articles: ArticleListItem[]; meta?: ApiMeta } | null> {
  try {
    const query = buildQuery({ page: params?.page, limit: params?.limit, sort: params?.sort });
    const { data, meta } = await serverApiData<{ author: User; articles: ArticleListItem[] }>(
      `/authors/${encodeURIComponent(username)}${query}`
    );
    return { ...data, meta };
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

export async function getBreakingArticles(limit = 5): Promise<ArticleListItem[]> {
  const { data } = await serverApiData<ArticleListItem[]>(`/articles/breaking?limit=${limit}`);
  return data;
}

export async function getMostRead(limit = 5): Promise<ArticleListItem[]> {
  const { data } = await serverApiData<ArticleListItem[]>(`/articles/most-read?limit=${limit}`);
  return data;
}

export async function getTrending(limit = 6): Promise<ArticleListItem[]> {
  const { data } = await serverApiData<ArticleListItem[]>(`/articles/trending?limit=${limit}`);
  return data;
}

export async function getHeroArticles(limit = 4): Promise<ArticleListItem[]> {
  const { data } = await serverApiData<ArticleListItem[]>(`/articles/hero?limit=${limit}`);
  return data;
}

export async function getFeaturedArticles(limit = 6): Promise<ArticleListItem[]> {
  const { data } = await serverApiData<ArticleListItem[]>(`/articles/featured?limit=${limit}`);
  return data;
}

export async function getMagazineArticles(limit = 5): Promise<ArticleListItem[]> {
  const { data } = await serverApiData<ArticleListItem[]>(`/articles/magazine?limit=${limit}`);
  return data;
}

export async function getLatestVideos(limit = 6): Promise<ArticleListItem[]> {
  const { data } = await serverApiData<ArticleListItem[]>(
    `/articles?contentType=VIDEO&limit=${limit}&sort=latest`
  );
  return data;
}

export async function getHomepageSections(): Promise<HomepageSection[]> {
  const { data } = await serverApiData<HomepageSection[]>(`/homepage-sections`);
  return data;
}

export async function getHomepageSectionAdmin(): Promise<HomepageSection[]> {
  const { data } = await serverApiData<HomepageSection[]>(`/homepage-sections/admin`);
  return data;
}

export async function createHomepageSection(data: {
  categoryId: string;
  title: string;
  isActive?: boolean;
  displayOrder?: number;
  articleLimit?: number;
  layoutStyle?: "grid" | "list" | "lead";
  contentType?: "ARTICLE" | "VIDEO";
}): Promise<HomepageSection> {
  const { data: section } = await apiFetch<HomepageSection>("/homepage-sections", {
    method: "POST",
    body: data,
  });
  return section;
}

export async function updateHomepageSection(
  id: string,
  data: Partial<{
    categoryId: string;
    title: string;
    isActive: boolean;
    displayOrder: number;
    articleLimit: number;
    layoutStyle: "grid" | "list" | "lead";
    contentType: "ARTICLE" | "VIDEO" | null;
  }>
): Promise<HomepageSection> {
  const { data: section } = await apiFetch<HomepageSection>(`/homepage-sections/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: data,
  });
  return section;
}

export async function deleteHomepageSection(id: string): Promise<void> {
  await apiFetch<void>(`/homepage-sections/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export async function getPublicSettings(): Promise<Record<string, string>> {
  try {
    const { data } = await serverApiData<Record<string, string>>("/settings/public");
    return data;
  } catch {
    return {};
  }
}

/** Public, server-filtered advertisements keyed by placement (empty when ads are disabled). */
export async function getPublicAdvertisements(): Promise<PublicAdvertisementsMap> {
  try {
    const { data } = await serverApiData<PublicAdvertisementsMap>("/advertisements/public");
    return data ?? {};
  } catch {
    return {};
  }
}

export async function getAdminAdvertisements(params?: {
  page?: number;
  limit?: number;
  q?: string;
  placement?: string;
  status?: string;
}): Promise<{ advertisements: AdvertisementAdmin[]; meta?: ApiMeta }> {
  const query = buildQuery({
    page: params?.page,
    limit: params?.limit,
    q: params?.q,
    placement: params?.placement,
    status: params?.status,
  });
  const payload = await apiFetch<AdvertisementAdmin[]>(`/advertisements/admin${query}`);
  return { advertisements: payload.data, meta: payload.meta };
}

export async function getAdminAdvertisement(id: string): Promise<AdvertisementAdmin> {
  const payload = await apiFetch<AdvertisementAdmin>(
    `/advertisements/admin/${encodeURIComponent(id)}`
  );
  return payload.data;
}

export async function createAdvertisement(input: AdvertisementInputPayload): Promise<AdvertisementAdmin> {
  const payload = await apiFetch<AdvertisementAdmin>("/advertisements", {
    method: "POST",
    body: input,
  });
  return payload.data;
}

export async function updateAdvertisement(
  id: string,
  input: Partial<AdvertisementInputPayload>
): Promise<AdvertisementAdmin> {
  const payload = await apiFetch<AdvertisementAdmin>(
    `/advertisements/${encodeURIComponent(id)}`,
    { method: "PATCH", body: input }
  );
  return payload.data;
}

export async function setAdvertisementStatus(
  id: string,
  status: "ACTIVE" | "INACTIVE"
): Promise<AdvertisementAdmin> {
  const payload = await apiFetch<AdvertisementAdmin>(
    `/advertisements/${encodeURIComponent(id)}/status`,
    { method: "PATCH", body: { status } }
  );
  return payload.data;
}

export async function deleteAdvertisement(id: string): Promise<void> {
  await apiFetch<{ message: string; id: string }>(`/advertisements/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export async function getCommentsForArticle(articleId: string): Promise<Comment[]> {
  try {
    const query = buildQuery({ articleId, limit: 50, sort: "oldest" });
    const { data } = await serverApiData<Comment[]>(`/comments${query}`);
    return data;
  } catch {
    return [];
  }
}

export interface HomeData {
  breaking: ArticleListItem[];
  hero: ArticleListItem[];
  latest: ArticleListItem[];
  featured: ArticleListItem[];
  magazine: ArticleListItem[];
  trending: ArticleListItem[];
  videos: ArticleListItem[];
  sections: HomepageSection[];
  settings: Record<string, string>;
  advertisements: PublicAdvertisementsMap;
}

export async function getHomeData(): Promise<HomeData> {
  const [
    breaking,
    latestResult,
    hero,
    featured,
    magazine,
    trending,
    videos,
    sections,
    settings,
    advertisements,
  ] = await Promise.all([
    getBreakingArticles(5).catch(() => [] as ArticleListItem[]),
    getArticles({ limit: 5, sort: "latest" }),
    getHeroArticles(4).catch(() => [] as ArticleListItem[]),
    getFeaturedArticles(5).catch(() => [] as ArticleListItem[]),
    getMagazineArticles(5).catch(() => [] as ArticleListItem[]),
    getTrending(5).catch(() => [] as ArticleListItem[]),
    getLatestVideos(6).catch(() => [] as ArticleListItem[]),
    getHomepageSections().catch(() => [] as HomepageSection[]),
    getPublicSettings(),
    getPublicAdvertisements(),
  ]);

  return {
    breaking,
    hero,
    latest: latestResult.articles,
    featured,
    magazine,
    trending,
    videos,
    sections,
    settings,
    advertisements,
  };
}

/* ------------------------------------------------------------------ */
/* Formatting helpers                                                  */
/* ------------------------------------------------------------------ */

export function formatDate(value: string | Date | null | undefined, locale = "en-US"): string {
  if (!value) return "";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(locale, { year: "numeric", month: "short", day: "numeric" });
}

export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return "";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function timeAgo(value: string | Date | null | undefined): string {
  if (!value) return "";
  const date = typeof value === "string" ? new Date(value) : value;
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} day${days === 1 ? "" : "s"} ago`;
  return formatDate(date);
}

export function readingTime(content?: string): number {
  if (!content) return 2;
  const words = content.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

/* ------------------------------------------------------------------ */
/* Admin helpers                                                       */
/* ------------------------------------------------------------------ */

/** Browser upload with progress reporting (XHR) and CSRF retry. */
export async function uploadMediaWithProgress(
  file: File,
  altText: string,
  onProgress?: (percent: number) => void
): Promise<MediaItem> {
  if (typeof window === "undefined") throw new ApiError("Uploads are only available in the browser", 400);

  const run = (csrfToken: string) =>
    new Promise<{ status: number; payload: ApiEnvelope<MediaItem> | null }>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", `${apiBase()}/media/upload`);
      xhr.withCredentials = true;
      xhr.setRequestHeader("Accept", "application/json");
      xhr.setRequestHeader("X-CSRF-Token", csrfToken);
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && onProgress) {
          onProgress(Math.round((event.loaded / event.total) * 100));
        }
      };
      xhr.onerror = () => reject(new ApiError("Network error while uploading. Check your connection and try again.", 0, "NETWORK_ERROR"));
      xhr.onabort = () => reject(new ApiError("Upload cancelled", 0, "UPLOAD_CANCELLED"));
      xhr.onload = () => {
        let payload: ApiEnvelope<MediaItem> | null = null;
        try {
          payload = JSON.parse(xhr.responseText) as ApiEnvelope<MediaItem>;
        } catch {
          payload = null;
        }
        resolve({ status: xhr.status, payload });
      };
      const form = new FormData();
      form.append("file", file);
      if (altText.trim()) form.append("altText", altText.trim());
      xhr.send(form);
    });

  let token = await ensureCsrfToken();
  let result = await run(token);
  if (result.status === 403 && result.payload?.error?.code === "CSRF_FAILED") {
    csrfTokenCache = null;
    token = await ensureCsrfToken(true);
    result = await run(token);
  }
  if (result.status < 200 || result.status >= 300 || !result.payload?.success) {
    throw new ApiError(
      result.payload?.error?.message || `Upload failed (${result.status})`,
      result.status,
      result.payload?.error?.code,
      result.payload?.error?.details
    );
  }
  onProgress?.(100);
  return result.payload.data;
}

export function formatBytes(bytes: number | null | undefined): string {
  if (!bytes || bytes < 1) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** index;
  return `${value.toFixed(index === 0 ? 0 : value >= 10 ? 0 : 1)} ${units[index]}`;
}

export function formatNumber(value: number | null | undefined): string {
  return new Intl.NumberFormat("en-US").format(value ?? 0);
}

export function slugifyClient(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

export function errorMessage(error: unknown, fallback = "Something went wrong. Please try again."): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

/** Extract field-level validation messages from a 422 response. */
export function validationErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError)) return {};
  const details = error.details;
  const result: Record<string, string> = {};
  if (Array.isArray(details)) {
    for (const entry of details) {
      if (entry && typeof entry === "object") {
        const path = (entry as { path?: unknown }).path;
        const message = (entry as { message?: unknown }).message;
        if (typeof path === "string" && typeof message === "string") {
          const key = path.split(".")[0];
          if (key && !result[key]) result[key] = message;
        }
      }
    }
  }
  return result;
}
