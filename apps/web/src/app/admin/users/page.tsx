"use client";

import * as React from "react";
import Link from "next/link";
import {
  Pencil,
  RefreshCw,
  Search,
  ShieldCheck,
  UserCheck,
  UserRound,
  UserX,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { useAdminUser } from "@/components/admin/admin-context";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { PageHeader } from "@/components/admin/PageHeader";
import { EmptyState, ErrorState } from "@/components/admin/States";
import { PaginationControls, RoleBadge, TableSkeleton } from "@/components/admin/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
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
  errorMessage,
  formatDateTime,
  formatNumber,
  initials,
  timeAgo,
  type Role,
  type User,
} from "@/lib/api";
import { ROLE_LABELS } from "@/lib/admin";

const ROLES: Role[] = ["SUPER_ADMIN", "ADMIN", "EDITOR", "AUTHOR", "MODERATOR", "READER"];

interface PendingToggle {
  user: User;
  nextActive: boolean;
}

export default function AdminUsersPage() {
  const currentUser = useAdminUser();
  const [users, setUsers] = React.useState<User[]>([]);
  const [meta, setMeta] = React.useState<ApiMeta | undefined>();
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [query, setQuery] = React.useState("");
  const [debouncedQuery, setDebouncedQuery] = React.useState("");
  const [role, setRole] = React.useState("");
  const [activeFilter, setActiveFilter] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [reloadKey, setReloadKey] = React.useState(0);
  const [pendingToggle, setPendingToggle] = React.useState<PendingToggle | null>(null);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  React.useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ page: String(page), limit: "10" });
    if (debouncedQuery) params.set("q", debouncedQuery);
    if (role) params.set("role", role);
    if (activeFilter) params.set("isActive", activeFilter);

    apiFetch<User[]>(`/users?${params.toString()}`)
      .then((payload) => {
        if (!active) return;
        setUsers(payload.data);
        setMeta(payload.meta);
        setError("");
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(errorMessage(err, "Could not load users."));
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [page, debouncedQuery, role, activeFilter, reloadKey]);

  function reload() {
    setLoading(true);
    setError("");
    setReloadKey((key) => key + 1);
  }

  function changeQuery(value: string) {
    setQuery(value);
    setLoading(true);
  }

  function changeFilter(setter: (value: string) => void, value: string) {
    setLoading(true);
    setter(value);
    setPage(1);
  }

  async function handleToggle() {
    if (!pendingToggle) return;
    const { user, nextActive } = pendingToggle;
    try {
      await apiFetch<{ user: User }>(`/users/${encodeURIComponent(user.id)}`, {
        method: "PATCH",
        body: { isActive: nextActive },
      });
      toast.success(nextActive ? `${user.name} activated.` : `${user.name} deactivated.`);
      setReloadKey((key) => key + 1);
    } catch (err) {
      toast.error(errorMessage(err, "Could not update the account status."));
      throw err;
    }
  }

  const hasFilters = Boolean(debouncedQuery) || Boolean(role) || Boolean(activeFilter);

  return (
    <div>
      <PageHeader
        title="Users"
        description="Manage accounts, roles and access to the newsroom and admin panel."
      />

      <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-border bg-card p-3 shadow-sm xl:flex-row xl:items-center">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => changeQuery(event.target.value)}
            placeholder="Search by name, username or email"
            className="pl-9"
            aria-label="Search users"
          />
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:flex xl:items-center">
          <Select
            value={role}
            onChange={(event) => changeFilter(setRole, event.target.value)}
            aria-label="Filter by role"
            className="min-w-[160px]"
          >
            <option value="">All roles</option>
            {ROLES.map((value) => (
              <option key={value} value={value}>
                {ROLE_LABELS[value]}
              </option>
            ))}
          </Select>
          <Select
            value={activeFilter}
            onChange={(event) => changeFilter(setActiveFilter, event.target.value)}
            aria-label="Filter by account status"
            className="min-w-[140px]"
          >
            <option value="">Any status</option>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </Select>
          <Button variant="outline" onClick={reload} disabled={loading}>
            <RefreshCw className={loading ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
            Refresh
          </Button>
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={7} columns={5} />
      ) : error ? (
        <ErrorState title="Users unavailable" message={error} onRetry={reload} />
      ) : users.length === 0 ? (
        <EmptyState
          icon={Users}
          title={hasFilters ? "No matching users" : "No users found"}
          description={
            hasFilters
              ? "Try a different search term or clear the filters."
              : "Registered accounts will appear here once users sign up."
          }
          action={
            hasFilters ? (
              <Button
                variant="outline"
                onClick={() => {
                  setQuery("");
                  setRole("");
                  setActiveFilter("");
                  setPage(1);
                  setLoading(true);
                }}
              >
                Clear filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
            <Table className="min-w-[900px]">
              <TableHeader className="bg-muted/40">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-5">User</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Last login</TableHead>
                  <TableHead className="pr-5 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((account) => {
                  const isSelf = account.id === currentUser.id;
                  const isActive = account.isActive !== false;
                  return (
                    <TableRow key={account.id}>
                      <TableCell className="pl-5">
                        <div className="flex items-center gap-3">
                          {account.avatarUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={account.avatarUrl}
                              alt=""
                              className="h-9 w-9 shrink-0 rounded-full border border-border object-cover"
                              loading="lazy"
                            />
                          ) : (
                            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 text-xs font-bold text-white">
                              {initials(account.name) || <UserRound className="h-4 w-4" />}
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-foreground">
                              {account.name}
                              {isSelf ? (
                                <span className="ml-1.5 text-[11px] font-medium text-muted-foreground">(you)</span>
                              ) : null}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">@{account.username}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="max-w-[210px] truncate text-sm text-muted-foreground">
                        {account.email || "—"}
                      </TableCell>
                      <TableCell>
                        <RoleBadge role={account.role} />
                      </TableCell>
                      <TableCell>
                        <Badge variant={isActive ? "success" : "destructive"}>
                          {isActive ? "Active" : "Inactive"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {account.lastLoginAt ? (
                          <span className="text-xs text-muted-foreground" title={formatDateTime(account.lastLoginAt)}>
                            {timeAgo(account.lastLoginAt)}
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">Never</span>
                        )}
                      </TableCell>
                      <TableCell className="pr-5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button variant="outline" size="sm" asChild>
                            <Link href={`/admin/users/${account.id}/edit`}>
                              <Pencil className="h-3.5 w-3.5" />
                              Edit
                            </Link>
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className={
                              isActive
                                ? "text-destructive hover:bg-destructive/10 hover:text-destructive"
                                : "text-emerald-600 hover:bg-emerald-500/10 hover:text-emerald-600 dark:text-emerald-400"
                            }
                            disabled={isSelf && isActive}
                            title={isSelf && isActive ? "You cannot deactivate your own account" : undefined}
                            onClick={() => setPendingToggle({ user: account, nextActive: !isActive })}
                          >
                            {isActive ? (
                              <>
                                <UserX className="h-3.5 w-3.5" />
                                Deactivate
                              </>
                            ) : (
                              <>
                                <UserCheck className="h-3.5 w-3.5" />
                                Activate
                              </>
                            )}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <ShieldCheck className="h-3.5 w-3.5" />
              {formatNumber(Number(meta?.total ?? users.length))} registered{" "}
              {Number(meta?.total ?? users.length) === 1 ? "account" : "accounts"}
            </p>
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

      <ConfirmDialog
        open={Boolean(pendingToggle)}
        onOpenChange={(open) => {
          if (!open) setPendingToggle(null);
        }}
        title={
          pendingToggle
            ? pendingToggle.nextActive
              ? `Activate ${pendingToggle.user.name}?`
              : `Deactivate ${pendingToggle.user.name}?`
            : "Update account status?"
        }
        description={
          pendingToggle?.nextActive
            ? "The user will be able to sign in and use the site again."
            : "The user will be signed out and blocked from signing in until reactivated. The last active Super Admin cannot be deactivated."
        }
        confirmLabel={pendingToggle?.nextActive ? "Activate user" : "Deactivate user"}
        variant={pendingToggle?.nextActive ? "default" : "destructive"}
        onConfirm={handleToggle}
      />
    </div>
  );
}
