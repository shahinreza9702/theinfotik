"use client";

import * as React from "react";
import Link from "next/link";
import {
  Code2,
  Image as ImageIcon,
  Megaphone,
  Pencil,
  Plus,
  Power,
  PowerOff,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { PageHeader } from "@/components/admin/PageHeader";
import { EmptyState, ErrorState } from "@/components/admin/States";
import { PaginationControls, TableSkeleton } from "@/components/admin/StatusBadge";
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
  deleteAdvertisement,
  errorMessage,
  formatDate,
  formatDateTime,
  getAdminAdvertisements,
  setAdvertisementStatus,
  type AdvertisementAdmin,
  type ApiMeta,
} from "@/lib/api";
import {
  ADVERTISEMENT_PLACEMENT_GROUPS,
  ADVERTISEMENT_PLACEMENT_LABELS,
  ADVERTISEMENT_STATUS_FILTERS,
  ADVERTISEMENT_STATUS_LABELS,
  ADVERTISEMENT_TYPE_LABELS,
  advertisementStatusVariant,
} from "@/lib/advertisements";

const PAGE_LIMIT = 10;

export default function AdminAdvertisementsPage() {
  const [advertisements, setAdvertisements] = React.useState<AdvertisementAdmin[]>([]);
  const [meta, setMeta] = React.useState<ApiMeta | undefined>();
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [query, setQuery] = React.useState("");
  const [debouncedQuery, setDebouncedQuery] = React.useState("");
  const [placement, setPlacement] = React.useState("ALL");
  const [status, setStatus] = React.useState("ALL");
  const [page, setPage] = React.useState(1);
  const [reloadKey, setReloadKey] = React.useState(0);
  const [deleting, setDeleting] = React.useState<AdvertisementAdmin | null>(null);
  const [togglingId, setTogglingId] = React.useState<string | null>(null);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  React.useEffect(() => {
    let active = true;
    getAdminAdvertisements({
      page,
      limit: PAGE_LIMIT,
      q: debouncedQuery || undefined,
      placement: placement !== "ALL" ? placement : undefined,
      status: status !== "ALL" ? status : undefined,
    })
      .then((result) => {
        if (!active) return;
        setAdvertisements(result.advertisements);
        setMeta(result.meta);
        setError("");
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(errorMessage(err, "Could not load advertisements."));
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [page, placement, status, debouncedQuery, reloadKey]);

  function reload() {
    setLoading(true);
    setError("");
    setReloadKey((key) => key + 1);
  }

  function updateQuery(value: string) {
    setQuery(value);
    setLoading(true);
  }

  function updatePlacement(value: string) {
    setLoading(true);
    setPlacement(value);
    setPage(1);
  }

  function updateStatus(value: string) {
    setLoading(true);
    setStatus(value);
    setPage(1);
  }

  function clearFilters() {
    setLoading(true);
    setQuery("");
    setDebouncedQuery("");
    setPlacement("ALL");
    setStatus("ALL");
    setPage(1);
  }

  async function handleToggle(ad: AdvertisementAdmin) {
    if (togglingId) return;
    const nextStatus = ad.status === "INACTIVE" ? "ACTIVE" : "INACTIVE";
    setTogglingId(ad.id);
    try {
      const updated = await setAdvertisementStatus(ad.id, nextStatus);
      setAdvertisements((current) =>
        current.map((item) => (item.id === updated.id ? updated : item))
      );
      toast.success(
        nextStatus === "ACTIVE"
          ? `"${ad.name}" activated.`
          : `"${ad.name}" deactivated.`
      );
    } catch (err) {
      toast.error(errorMessage(err, "Could not update the advertisement status."));
    } finally {
      setTogglingId(null);
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    try {
      await deleteAdvertisement(deleting.id);
      toast.success(`Advertisement "${deleting.name}" deleted.`);
      if (advertisements.length === 1 && page > 1) {
        setLoading(true);
        setPage(page - 1);
      } else {
        reload();
      }
    } catch (err) {
      toast.error(errorMessage(err, "Could not delete the advertisement."));
      throw err;
    }
  }

  const hasFilters = Boolean(debouncedQuery) || placement !== "ALL" || status !== "ALL";

  return (
    <div>
      <PageHeader
        title="Advertisements"
        description="Manage sponsored placements across the homepage, article pages, and video pages."
        actions={
          <Button asChild>
            <Link href="/admin/advertisements/new">
              <Plus className="h-4 w-4" />
              New advertisement
            </Link>
          </Button>
        }
      />

      <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-border bg-card p-3 shadow-sm lg:flex-row lg:items-center">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => updateQuery(event.target.value)}
            placeholder="Search by name, advertiser or headline"
            className="pl-9"
            aria-label="Search advertisements"
          />
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:flex lg:items-center">
          <Select
            value={placement}
            onChange={(event) => updatePlacement(event.target.value)}
            aria-label="Filter by placement"
            className="min-w-[170px]"
          >
            <option value="ALL">All placements</option>
            {ADVERTISEMENT_PLACEMENT_GROUPS.map((group) => (
              <optgroup key={group.label} label={group.label}>
                {group.placements.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>
          <Select
            value={status}
            onChange={(event) => updateStatus(event.target.value)}
            aria-label="Filter by status"
            className="min-w-[140px]"
          >
            <option value="ALL">All statuses</option>
            {ADVERTISEMENT_STATUS_FILTERS.map((value) => (
              <option key={value} value={value}>
                {ADVERTISEMENT_STATUS_LABELS[value]}
              </option>
            ))}
          </Select>
          <Button
            variant="outline"
            onClick={reload}
            disabled={loading}
            className="col-span-2 sm:col-span-1"
          >
            <RefreshCw className={loading ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
            Refresh
          </Button>
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={6} columns={8} />
      ) : error ? (
        <ErrorState title="Advertisements unavailable" message={error} onRetry={reload} />
      ) : advertisements.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title={hasFilters ? "No matching advertisements" : "No advertisements yet"}
          description={
            hasFilters
              ? "Try a different search term, placement, or status filter."
              : "Create your first advertisement to fill a placement on the public site."
          }
          action={
            hasFilters ? (
              <Button variant="outline" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : (
              <Button asChild>
                <Link href="/admin/advertisements/new">
                  <Plus className="h-4 w-4" />
                  New advertisement
                </Link>
              </Button>
            )
          }
        />
      ) : (
        <>
          <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
            <Table className="min-w-[1120px]">
              <TableHeader className="bg-muted/40">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-5">Advertisement</TableHead>
                  <TableHead>Advertiser</TableHead>
                  <TableHead>Placement</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-center">Order</TableHead>
                  <TableHead>Schedule</TableHead>
                  <TableHead className="pr-5 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {advertisements.map((ad) => {
                  const isInactive = ad.status === "INACTIVE";
                  const storedLabel = ADVERTISEMENT_STATUS_LABELS[ad.status];
                  const effectiveLabel = ADVERTISEMENT_STATUS_LABELS[ad.effectiveStatus];
                  const showStored =
                    ad.status !== "INACTIVE" && ad.status !== ad.effectiveStatus;
                  return (
                    <TableRow key={ad.id}>
                      <TableCell className="max-w-[300px] pl-5">
                        <div className="flex items-center gap-3">
                          <div className="grid h-12 w-16 shrink-0 place-items-center overflow-hidden rounded-lg border border-border bg-muted">
                            {ad.adType === "IMAGE" && ad.imageUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={ad.imageUrl}
                                alt=""
                                className="h-full w-full object-contain"
                                loading="lazy"
                              />
                            ) : (
                              <Code2 className="h-4 w-4 text-muted-foreground" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p
                              className="truncate font-semibold text-foreground"
                              title={ad.name}
                            >
                              {ad.name}
                            </p>
                            <p className="mt-0.5 truncate text-xs text-muted-foreground" title={ad.title ?? undefined}>
                              {ad.title || "No headline"}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="max-w-[180px]">
                        <p className="truncate text-sm text-foreground" title={ad.advertiserName}>
                          {ad.advertiserName}
                        </p>
                      </TableCell>
                      <TableCell>
                        <span className="text-xs font-medium text-foreground">
                          {ADVERTISEMENT_PLACEMENT_LABELS[ad.placement]}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                          {ad.adType === "IMAGE" ? (
                            <ImageIcon className="h-3.5 w-3.5" />
                          ) : (
                            <Code2 className="h-3.5 w-3.5" />
                          )}
                          {ADVERTISEMENT_TYPE_LABELS[ad.adType]}
                        </span>
                      </TableCell>
                      <TableCell>
                        <Badge variant={advertisementStatusVariant(ad.effectiveStatus)}>
                          {effectiveLabel}
                        </Badge>
                        {showStored ? (
                          <p className="mt-1 text-[11px] text-muted-foreground">
                            Stored: {storedLabel}
                          </p>
                        ) : null}
                      </TableCell>
                      <TableCell className="text-center text-sm tabular-nums text-muted-foreground">
                        {ad.displayOrder}
                      </TableCell>
                      <TableCell>
                        <p
                          className="text-xs text-muted-foreground"
                          title={ad.startDate ? formatDateTime(ad.startDate) : undefined}
                        >
                          Start: {ad.startDate ? formatDate(ad.startDate) : "Immediately"}
                        </p>
                        <p
                          className="mt-0.5 text-xs text-muted-foreground"
                          title={ad.endDate ? formatDateTime(ad.endDate) : undefined}
                        >
                          End: {ad.endDate ? formatDate(ad.endDate) : "No end"}
                        </p>
                      </TableCell>
                      <TableCell className="pr-5 text-right">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          <Button variant="outline" size="sm" asChild>
                            <Link href={`/admin/advertisements/${ad.id}/edit`}>
                              <Pencil className="h-3.5 w-3.5" />
                              Edit
                            </Link>
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => void handleToggle(ad)}
                            disabled={togglingId === ad.id}
                            aria-label={
                              isInactive
                                ? `Activate ${ad.name}`
                                : `Deactivate ${ad.name}`
                            }
                          >
                            {isInactive ? (
                              <Power className="h-3.5 w-3.5" />
                            ) : (
                              <PowerOff className="h-3.5 w-3.5" />
                            )}
                            {togglingId === ad.id
                              ? "Updating…"
                              : isInactive
                                ? "Activate"
                                : "Deactivate"}
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                            onClick={() => setDeleting(ad)}
                            aria-label={`Delete ${ad.name}`}
                            title="Delete advertisement"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
          <PaginationControls
            meta={meta}
            onPageChange={(nextPage) => {
              setLoading(true);
              setPage(nextPage);
            }}
            disabled={loading}
          />
        </>
      )}

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        title={deleting ? `Delete "${deleting.name}"?` : "Delete advertisement?"}
        description="This permanently removes the advertisement from the database and all public placements. This action cannot be undone."
        confirmLabel="Delete advertisement"
        onConfirm={handleDelete}
      />
    </div>
  );
}
