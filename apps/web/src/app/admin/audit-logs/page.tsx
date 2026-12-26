"use client";

import * as React from "react";
import {
  Activity,
  Clock,
  Eye,
  Globe2,
  RefreshCw,
  Search,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { PageHeader } from "@/components/admin/PageHeader";
import { EmptyState, ErrorState } from "@/components/admin/States";
import { PaginationControls, RoleBadge, TableSkeleton } from "@/components/admin/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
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
  type ApiMeta,
  type AuditLogItem,
  errorMessage,
  formatDateTime,
  formatNumber,
  timeAgo,
} from "@/lib/api";
import { humanizeAction } from "@/lib/admin";

const PAGE_SIZE = 25;

function prettyJson(value: unknown): string {
  if (value === null || value === undefined) return "—";
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

function hasDetails(log: AuditLogItem): boolean {
  return (
    (log.oldData !== null && log.oldData !== undefined) ||
    (log.newData !== null && log.newData !== undefined) ||
    Boolean(log.userAgent) ||
    Boolean(log.entityId)
  );
}

function actionTone(action: string): string {
  const value = action.toUpperCase();
  if (value.includes("DELETE") || value.includes("REJECT") || value.includes("DEACTIVATE")) {
    return "bg-rose-500/10 text-rose-600 dark:text-rose-400";
  }
  if (value.includes("CREATE") || value.includes("REGISTER")) {
    return "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400";
  }
  if (value.includes("LOGIN") || value.includes("AUTH") || value.includes("PASSWORD")) {
    return "bg-amber-500/10 text-amber-600 dark:text-amber-400";
  }
  return "bg-sky-500/10 text-sky-600 dark:text-sky-400";
}

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = React.useState<AuditLogItem[]>([]);
  const [meta, setMeta] = React.useState<ApiMeta | undefined>();
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [query, setQuery] = React.useState("");
  const [debouncedQuery, setDebouncedQuery] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [reloadKey, setReloadKey] = React.useState(0);
  const [selected, setSelected] = React.useState<AuditLogItem | null>(null);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  React.useEffect(() => {
    let active = true;
    const params = new URLSearchParams({
      page: String(page),
      limit: String(PAGE_SIZE),
    });
    if (debouncedQuery) params.set("q", debouncedQuery);

    apiFetch<AuditLogItem[]>(`/audit-logs?${params.toString()}`)
      .then((payload) => {
        if (!active) return;
        setLogs(payload.data);
        setMeta(payload.meta);
        setError("");
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(errorMessage(err, "Could not load the audit trail."));
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [page, debouncedQuery, reloadKey]);

  function reload() {
    setLoading(true);
    setError("");
    setReloadKey((key) => key + 1);
  }

  function changeQuery(value: string) {
    setQuery(value);
    setLoading(true);
  }

  const searching = Boolean(debouncedQuery);

  return (
    <div>
      <PageHeader
        title="Audit logs"
        description="A chronological record of content, account, moderation and settings changes across the newsroom."
        actions={
          <Button variant="outline" onClick={reload} disabled={loading}>
            <RefreshCw className={loading ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
            Refresh
          </Button>
        }
      />

      <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-border bg-card p-3 shadow-sm sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => changeQuery(event.target.value)}
            placeholder="Search by action or entity type (e.g. ARTICLE_UPDATE, Comment)"
            className="pl-9"
            aria-label="Search audit logs"
          />
        </div>
        <p className="inline-flex items-center gap-1.5 px-1 text-xs text-muted-foreground">
          <ShieldCheck className="h-3.5 w-3.5" />
          {meta?.total !== undefined
            ? `${formatNumber(Number(meta.total))} recorded ${Number(meta.total) === 1 ? "entry" : "entries"}`
            : "Admin actions only"}
        </p>
      </div>

      {loading ? (
        <TableSkeleton rows={10} columns={6} />
      ) : error ? (
        <ErrorState title="Audit trail unavailable" message={error} onRetry={reload} />
      ) : logs.length === 0 ? (
        <EmptyState
          icon={Activity}
          title={searching ? "No matching audit entries" : "No audit activity yet"}
          description={
            searching
              ? "Try a different action or entity search term, or clear the search to see all entries."
              : "Actions such as publishing articles, moderating comments or updating settings will appear here."
          }
          action={
            searching ? (
              <Button variant="ghost" onClick={() => changeQuery("")}>
                Clear search
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
            <Table className="min-w-[1000px]">
              <TableHeader className="bg-muted/40">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-5">Action</TableHead>
                  <TableHead>Entity</TableHead>
                  <TableHead>User</TableHead>
                  <TableHead>IP address</TableHead>
                  <TableHead>Timestamp</TableHead>
                  <TableHead className="pr-5 text-right">Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className="pl-5">
                      <div className="flex items-center gap-3">
                        <span
                          className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${actionTone(
                            log.action
                          )}`}
                        >
                          <Activity className="h-3.5 w-3.5" />
                        </span>
                        <div className="min-w-0">
                          <p className="whitespace-nowrap text-sm font-semibold text-foreground">
                            {humanizeAction(log.action)}
                          </p>
                          <p className="whitespace-nowrap font-mono text-[10px] text-muted-foreground">
                            {log.action}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">{log.entityType}</Badge>
                      {log.entityId ? (
                        <p
                          className="mt-1 max-w-[150px] truncate font-mono text-[10px] text-muted-foreground"
                          title={log.entityId}
                        >
                          {log.entityId}
                        </p>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      {log.user ? (
                        <div className="flex items-center gap-2.5">
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-slate-600 to-slate-800 text-[10px] font-bold text-white">
                            {log.user.name.slice(0, 1).toUpperCase()}
                          </span>
                          <div className="min-w-0">
                            <p className="max-w-[160px] truncate text-sm font-medium text-foreground">
                              {log.user.name}
                            </p>
                            <p className="max-w-[160px] truncate text-[11px] text-muted-foreground">
                              @{log.user.username}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                          <UserRound className="h-3.5 w-3.5" />
                          System
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <span className="inline-flex items-center gap-1.5 font-mono text-xs text-muted-foreground">
                        <Globe2 className="h-3 w-3" />
                        {log.ipAddress || "—"}
                      </span>
                    </TableCell>
                    <TableCell>
                      <p
                        className="whitespace-nowrap text-xs font-medium text-foreground"
                        title={formatDateTime(log.createdAt)}
                      >
                        {timeAgo(log.createdAt)}
                      </p>
                      <p className="mt-0.5 whitespace-nowrap text-[11px] text-muted-foreground">
                        {formatDateTime(log.createdAt)}
                      </p>
                    </TableCell>
                    <TableCell className="pr-5 text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setSelected(log)}
                        disabled={!hasDetails(log)}
                        title={hasDetails(log) ? "View audit entry details" : "No additional details recorded"}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        View
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <PaginationControls
            meta={meta}
            onPageChange={(next) => {
              setLoading(true);
              setPage(next);
            }}
            disabled={loading}
          />
        </>
      )}

      <Dialog open={Boolean(selected)} onOpenChange={(open) => (!open ? setSelected(null) : undefined)}>
        <DialogContent className="max-w-2xl">
          {selected ? (
            <>
              <DialogHeader>
                <DialogTitle>{humanizeAction(selected.action)}</DialogTitle>
                <DialogDescription>
                  {selected.entityType}
                  {selected.entityId ? ` · ${selected.entityId}` : ""} ·{" "}
                  {formatDateTime(selected.createdAt)}
                </DialogDescription>
              </DialogHeader>
              <div className="flex-1 space-y-4 overflow-y-auto p-5 admin-scrollbar sm:p-6">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-border bg-muted/20 p-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                      User
                    </p>
                    {selected.user ? (
                      <div className="mt-1.5 flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-foreground">{selected.user.name}</span>
                        <span className="text-xs text-muted-foreground">@{selected.user.username}</span>
                        <RoleBadge role={selected.user.role} />
                      </div>
                    ) : (
                      <p className="mt-1 text-sm text-foreground">System</p>
                    )}
                  </div>
                  <div className="rounded-xl border border-border bg-muted/20 p-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                      Technical details
                    </p>
                    <p className="mt-1.5 flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
                      <Clock className="h-3 w-3 shrink-0" />
                      {formatDateTime(selected.createdAt)}
                    </p>
                    <p className="mt-1 truncate font-mono text-[11px] text-muted-foreground">
                      IP: {selected.ipAddress || "—"}
                    </p>
                  </div>
                </div>

                {selected.userAgent ? (
                  <div>
                    <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      User agent
                    </p>
                    <p className="break-all rounded-xl border border-border bg-muted/30 p-3 font-mono text-[11px] leading-5 text-muted-foreground">
                      {selected.userAgent}
                    </p>
                  </div>
                ) : null}

                <div className="grid gap-4 lg:grid-cols-2">
                  <div className="min-w-0">
                    <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      Previous data
                    </p>
                    <pre className="max-h-72 overflow-auto rounded-xl border border-border bg-slate-950/95 p-3 font-mono text-[11px] leading-5 text-slate-100 admin-scrollbar">
                      {prettyJson(selected.oldData)}
                    </pre>
                  </div>
                  <div className="min-w-0">
                    <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      Updated data
                    </p>
                    <pre className="max-h-72 overflow-auto rounded-xl border border-border bg-slate-950/95 p-3 font-mono text-[11px] leading-5 text-slate-100 admin-scrollbar">
                      {prettyJson(selected.newData)}
                    </pre>
                  </div>
                </div>
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
