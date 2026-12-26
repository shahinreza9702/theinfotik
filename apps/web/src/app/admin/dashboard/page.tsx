"use client";

import * as React from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  BarChart3,
  Eye,
  FileText,
  Image as ImageIcon,
  MessageSquare,
  Newspaper,
  PenSquare,
  RefreshCw,
  TrendingUp,
  Users,
} from "lucide-react";
import { useAdminUser } from "@/components/admin/admin-context";
import { PageHeader } from "@/components/admin/PageHeader";
import { EmptyState, ErrorState } from "@/components/admin/States";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  apiFetch,
  type AnalyticsOverview,
  errorMessage,
  formatDateTime,
  formatNumber,
  timeAgo,
} from "@/lib/api";
import {
  ARTICLE_STATUS_LABELS,
  ARTICLE_STATUS_ORDER,
  humanizeAction,
  isWriterRole,
} from "@/lib/admin";
import { cn } from "@/lib/utils";

function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  accent,
}: {
  label: string;
  value: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
}) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-sm transition-shadow hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{value}</p>
          <p className="mt-1.5 truncate text-xs text-muted-foreground">{hint}</p>
        </div>
        <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-xl", accent)}>
          <Icon className="h-[18px] w-[18px]" />
        </span>
      </div>
    </div>
  );
}

export default function AdminDashboardPage() {
  const user = useAdminUser();
  const [data, setData] = React.useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [reloadKey, setReloadKey] = React.useState(0);

  React.useEffect(() => {
    let active = true;
    apiFetch<AnalyticsOverview>("/analytics/overview")
      .then((payload) => {
        if (!active) return;
        setData(payload.data);
        setError("");
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(errorMessage(err, "Could not load the newsroom overview."));
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  function retry() {
    setLoading(true);
    setError("");
    setReloadKey((key) => key + 1);
  }

  const canWrite = isWriterRole(user.role);
  const isModerator = user.role === "MODERATOR";

  const header = (
    <PageHeader
      title={`Welcome back, ${user.name.split(" ")[0]}`}
      description={
        isModerator
          ? "Moderation queue and community activity across TheInfoTik."
          : "Newsroom performance, publishing pipeline and audience activity."
      }
      actions={
        canWrite ? (
          <Button asChild>
            <Link href="/admin/articles/new">
              <PenSquare className="h-4 w-4" />
              New article
            </Link>
          </Button>
        ) : undefined
      }
    />
  );

  if (loading) {
    return (
      <div>
        {header}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-[118px] rounded-2xl" />
          ))}
        </div>
        <div className="mt-6 grid gap-6 xl:grid-cols-2">
          <Skeleton className="h-72 rounded-2xl" />
          <Skeleton className="h-72 rounded-2xl" />
        </div>
        <Skeleton className="mt-6 h-80 rounded-2xl" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div>
        {header}
        <ErrorState
          title="Overview unavailable"
          message={error || "Analytics data could not be loaded."}
          onRetry={retry}
        />
      </div>
    );
  }

  const { totals, views, articleStatusCounts, topArticles, topCategories, topAuthors, recentAudit } =
    data;

  return (
    <div>
      {header}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Published articles"
          value={formatNumber(totals.publishedArticles)}
          hint={`${formatNumber(totals.articles)} articles in total`}
          icon={Newspaper}
          accent="bg-primary/10 text-primary"
        />
        <StatCard
          label="Total views"
          value={formatNumber(totals.totalViews)}
          hint={`${formatNumber(views.today)} views today`}
          icon={Eye}
          accent="bg-sky-500/10 text-sky-600 dark:text-sky-400"
        />
        <StatCard
          label="Views this week"
          value={formatNumber(views.last7Days)}
          hint={`${formatNumber(views.last30Days)} in the last 30 days`}
          icon={TrendingUp}
          accent="bg-violet-500/10 text-violet-600 dark:text-violet-400"
        />
        <StatCard
          label="Pending comments"
          value={formatNumber(totals.pendingComments)}
          hint="Awaiting moderation"
          icon={MessageSquare}
          accent="bg-amber-500/10 text-amber-600 dark:text-amber-400"
        />
        <StatCard
          label="Registered users"
          value={formatNumber(totals.users)}
          hint={`${formatNumber(totals.newsletterSubscribers)} newsletter subscribers`}
          icon={Users}
          accent="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
        />
        <StatCard
          label="Media uploads"
          value={formatNumber(totals.media)}
          hint="Images in the media library"
          icon={ImageIcon}
          accent="bg-rose-500/10 text-rose-600 dark:text-rose-400"
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-foreground">Publishing pipeline</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Stories at every stage of the editorial workflow.
              </p>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link href="/admin/articles">
                All articles
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {ARTICLE_STATUS_ORDER.map((status) => (
              <Link
                key={status}
                href={`/admin/articles?status=${status}`}
                className="group rounded-xl border border-border bg-background p-4 transition-all hover:border-primary/40 hover:bg-primary/5 hover:shadow-sm"
              >
                <span className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  {ARTICLE_STATUS_LABELS[status]}
                  <ArrowRight className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100" />
                </span>
                <strong className="mt-1.5 block text-2xl font-bold text-foreground">
                  {formatNumber(articleStatusCounts[status] ?? 0)}
                </strong>
              </Link>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-foreground">Top categories</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Sections ranked by published stories and total reads.
              </p>
            </div>
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-primary">
              <BarChart3 className="h-4 w-4" />
            </span>
          </div>
          {topCategories.length === 0 ? (
            <EmptyState
              className="mt-4 border-0 bg-muted/20 py-8"
              icon={BarChart3}
              title="No category data yet"
              description="Once articles are published, category performance will appear here."
            />
          ) : (
            <ul className="mt-4 divide-y divide-border">
              {topCategories.map((category, index) => (
                <li key={category.id} className="flex items-center gap-3 py-3 text-sm">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-muted text-[11px] font-bold text-muted-foreground">
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-medium text-foreground">
                    {category.name}
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {formatNumber(category.articleCount)} articles
                  </span>
                  <Badge variant="outline" className="shrink-0 tabular-nums">
                    {formatNumber(category.views)} views
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="flex items-center justify-between gap-3 p-5 sm:p-6">
            <div>
              <h2 className="text-base font-semibold text-foreground">Most read articles</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">Published stories with the most views.</p>
            </div>
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
              <FileText className="h-4 w-4" />
            </span>
          </div>
          {topArticles.length === 0 ? (
            <div className="px-5 pb-6 sm:px-6">
              <EmptyState
                icon={FileText}
                title="No published articles yet"
                description="Publish your first story to start tracking readership."
                action={
                  canWrite ? (
                    <Button asChild size="sm">
                      <Link href="/admin/articles/new">Create article</Link>
                    </Button>
                  ) : undefined
                }
              />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-5 sm:pl-6">Article</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead className="pr-5 text-right sm:pr-6">Views</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {topArticles.map((article) => (
                  <TableRow key={article.id}>
                    <TableCell className="max-w-[360px] pl-5 sm:pl-6">
                      <Link
                        href={`/admin/articles/${article.id}/edit`}
                        className="line-clamp-2 font-medium text-foreground transition-colors hover:text-primary"
                      >
                        {article.title}
                      </Link>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {article.author?.name ?? "Unknown author"}
                        {article.publishedAt ? ` · ${timeAgo(article.publishedAt)}` : ""}
                      </p>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">{article.category?.name ?? "Uncategorized"}</Badge>
                    </TableCell>
                    <TableCell className="pr-5 text-right font-semibold tabular-nums sm:pr-6">
                      {formatNumber(article.viewCount)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </section>

        <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-foreground">Top authors</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">Contributors ranked by readership.</p>
            </div>
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <Users className="h-4 w-4" />
            </span>
          </div>
          {topAuthors.length === 0 ? (
            <EmptyState
              className="mt-4 border-0 bg-muted/20 py-8"
              icon={Users}
              title="No author data yet"
              description="Author performance appears after stories are published."
            />
          ) : (
            <ol className="mt-4 space-y-3">
              {topAuthors.map((author, index) => (
                <li key={author.id} className="flex items-center gap-3 rounded-xl border border-border bg-background p-3">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 text-xs font-bold text-white">
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/author/${author.username}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block truncate text-sm font-semibold text-foreground hover:text-primary"
                    >
                      {author.name}
                    </Link>
                    <p className="truncate text-xs text-muted-foreground">@{author.username}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-semibold tabular-nums text-foreground">
                      {formatNumber(author.views)}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {formatNumber(author.articleCount)} articles
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      <section className="mt-6 overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <Activity className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-foreground">Recent admin activity</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">Latest actions recorded in the audit trail.</p>
            </div>
          </div>
          <Button variant="outline" size="sm" asChild>
            <Link href="/admin/audit-logs">
              View all logs
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
        {recentAudit.length === 0 ? (
          <div className="px-5 pb-6 sm:px-6">
            <EmptyState
              icon={Activity}
              title="No admin activity yet"
              description="Content, user and settings changes will be listed here."
            />
          </div>
        ) : (
          <ul className="divide-y divide-border border-t border-border">
            {recentAudit.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-col gap-1.5 px-5 py-3.5 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-6"
              >
                <p className="min-w-0 text-foreground">
                  <span className="font-semibold">{entry.user?.name ?? "System"}</span>{" "}
                  <span className="text-muted-foreground">{humanizeAction(entry.action).toLowerCase()}</span>{" "}
                  <Badge variant="outline" className="align-middle">
                    {entry.entityType}
                  </Badge>
                </p>
                <span className="shrink-0 text-xs text-muted-foreground" title={formatDateTime(entry.createdAt)}>
                  {timeAgo(entry.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="mt-6 flex justify-end">
        <Button variant="ghost" size="sm" onClick={retry} className="text-muted-foreground">
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh data
        </Button>
      </div>
    </div>
  );
}
