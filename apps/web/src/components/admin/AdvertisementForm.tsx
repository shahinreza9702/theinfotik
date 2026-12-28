"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  AlertCircle,
  ArrowLeft,
  Code2,
  Image as ImageIcon,
  Loader2,
  Megaphone,
  Save,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { ErrorState } from "@/components/admin/States";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  createAdvertisement,
  deleteAdvertisement,
  errorMessage,
  getAdminAdvertisement,
  updateAdvertisement,
  validationErrors,
  type AdvertisementAdmin,
  type AdvertisementInputPayload,
} from "@/lib/api";
import {
  ADVERTISEMENT_PLACEMENTS,
  ADVERTISEMENT_PLACEMENT_GROUPS,
  isHttpUrl,
} from "@/lib/advertisements";

const advertisementFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Name must be at least 2 characters.")
      .max(120, "Name must be 120 characters or fewer."),
    advertiserName: z
      .string()
      .trim()
      .min(2, "Advertiser name must be at least 2 characters.")
      .max(120, "Advertiser name must be 120 characters or fewer."),
    title: z.string().trim().max(160, "Title must be 160 characters or fewer."),
    description: z.string().trim().max(600, "Description must be 600 characters or fewer."),
    placement: z.enum(ADVERTISEMENT_PLACEMENTS),
    adType: z.enum(["IMAGE", "HTML"]),
    imageUrl: z.string().trim().max(2048, "URL must be 2,048 characters or fewer."),
    mobileImageUrl: z.string().trim().max(2048, "URL must be 2,048 characters or fewer."),
    targetUrl: z.string().trim().max(2048, "URL must be 2,048 characters or fewer."),
    htmlContent: z.string().max(20000, "HTML content must be 20,000 characters or fewer."),
    displayOrder: z
      .string()
      .trim()
      .refine((value) => value === "" || /^\d{1,6}$/.test(value), {
        message: "Display order must be a whole number from 0 to 100000.",
      })
      .refine((value) => value === "" || Number(value) <= 100000, {
        message: "Display order must be 100000 or less.",
      }),
    startDate: z.string(),
    endDate: z.string(),
    status: z.enum(["ACTIVE", "INACTIVE", "SCHEDULED"]),
    openInNewTab: z.boolean(),
    relSponsored: z.boolean(),
  })
  .superRefine((values, ctx) => {
    if (values.adType === "IMAGE") {
      if (!values.imageUrl) {
        ctx.addIssue({
          code: "custom",
          path: ["imageUrl"],
          message: "Desktop image URL is required for image ads.",
        });
      } else if (!isHttpUrl(values.imageUrl)) {
        ctx.addIssue({
          code: "custom",
          path: ["imageUrl"],
          message: "Enter a valid http(s) image URL.",
        });
      }
      if (values.mobileImageUrl && !isHttpUrl(values.mobileImageUrl)) {
        ctx.addIssue({
          code: "custom",
          path: ["mobileImageUrl"],
          message: "Enter a valid http(s) image URL, or leave it blank.",
        });
      }
      if (!values.targetUrl) {
        ctx.addIssue({
          code: "custom",
          path: ["targetUrl"],
          message: "Destination URL is required for image ads.",
        });
      } else if (!isHttpUrl(values.targetUrl)) {
        ctx.addIssue({
          code: "custom",
          path: ["targetUrl"],
          message: "Enter a valid http(s) destination URL.",
        });
      }
    } else if (!values.htmlContent.trim()) {
      ctx.addIssue({
        code: "custom",
        path: ["htmlContent"],
        message: "HTML content is required for HTML ads.",
      });
    }

    const start = values.startDate ? new Date(values.startDate) : null;
    const end = values.endDate ? new Date(values.endDate) : null;
    if (start && Number.isNaN(start.getTime())) {
      ctx.addIssue({ code: "custom", path: ["startDate"], message: "Enter a valid start date." });
    }
    if (end && Number.isNaN(end.getTime())) {
      ctx.addIssue({ code: "custom", path: ["endDate"], message: "Enter a valid end date." });
    }
    if (start && end && !Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && end.getTime() <= start.getTime()) {
      ctx.addIssue({
        code: "custom",
        path: ["endDate"],
        message: "End date must be after the start date.",
      });
    }
    if (values.status === "SCHEDULED") {
      if (!start || Number.isNaN(start.getTime())) {
        ctx.addIssue({
          code: "custom",
          path: ["startDate"],
          message: "Scheduled advertisements require a start date.",
        });
      } else if (start.getTime() <= Date.now()) {
        ctx.addIssue({
          code: "custom",
          path: ["startDate"],
          message: "Scheduled advertisements require a start date in the future.",
        });
      }
    }
  });

type AdvertisementFormValues = z.infer<typeof advertisementFormSchema>;

interface AdvertisementFormProps {
  mode: "create" | "edit";
  advertisementId?: string;
}

const EMPTY_VALUES: AdvertisementFormValues = {
  name: "",
  advertiserName: "",
  title: "",
  description: "",
  placement: "HOME_TOP",
  adType: "IMAGE",
  imageUrl: "",
  mobileImageUrl: "",
  targetUrl: "",
  htmlContent: "",
  displayOrder: "0",
  startDate: "",
  endDate: "",
  status: "ACTIVE",
  openInNewTab: true,
  relSponsored: true,
};

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="mt-1.5 flex items-start gap-1.5 text-xs font-medium text-destructive" role="alert">
      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <span>{message}</span>
    </p>
  );
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/** Converts an ISO timestamp to the local datetime-local input format. */
function toDatetimeLocal(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function toIso(value: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function advertisementToFormValues(ad: AdvertisementAdmin): AdvertisementFormValues {
  return {
    name: ad.name,
    advertiserName: ad.advertiserName,
    title: ad.title ?? "",
    description: ad.description ?? "",
    placement: ad.placement,
    adType: ad.adType,
    imageUrl: ad.imageUrl ?? "",
    mobileImageUrl: ad.mobileImageUrl ?? "",
    targetUrl: ad.targetUrl ?? "",
    htmlContent: ad.htmlContent ?? "",
    displayOrder: String(ad.displayOrder ?? 0),
    startDate: toDatetimeLocal(ad.startDate),
    endDate: toDatetimeLocal(ad.endDate),
    status: ad.status === "INACTIVE" ? "INACTIVE" : ad.status === "SCHEDULED" ? "SCHEDULED" : "ACTIVE",
    openInNewTab: ad.openInNewTab,
    relSponsored: ad.relSponsored,
  };
}

export function AdvertisementForm({ mode, advertisementId }: AdvertisementFormProps) {
  const router = useRouter();
  const [loading, setLoading] = React.useState(mode === "edit");
  const [loadError, setLoadError] = React.useState("");
  const [reloadKey, setReloadKey] = React.useState(0);
  const [saving, setSaving] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<AdvertisementFormValues>({
    resolver: zodResolver(advertisementFormSchema),
    mode: "onTouched",
    defaultValues: EMPTY_VALUES,
  });

  const adType = useWatch({ control, name: "adType" });
  const imageUrl = useWatch({ control, name: "imageUrl" }) ?? "";
  const mobileImageUrl = useWatch({ control, name: "mobileImageUrl" }) ?? "";

  React.useEffect(() => {
    if (mode !== "edit" || !advertisementId) return;
    let active = true;
    getAdminAdvertisement(advertisementId)
      .then((ad) => {
        if (!active) return;
        reset(advertisementToFormValues(ad));
        setLoadError("");
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(errorMessage(err, "Could not load this advertisement."));
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [mode, advertisementId, reset, reloadKey]);

  const onSubmit = handleSubmit(async (values) => {
    setSaving(true);
    try {
      const body: AdvertisementInputPayload = {
        name: values.name.trim(),
        advertiserName: values.advertiserName.trim(),
        title: values.title.trim() || null,
        description: values.description.trim() || null,
        placement: values.placement,
        adType: values.adType,
        status: values.status,
        displayOrder: Number.parseInt(values.displayOrder || "0", 10) || 0,
        startDate: toIso(values.startDate),
        endDate: toIso(values.endDate),
        openInNewTab: values.openInNewTab,
        relSponsored: values.relSponsored,
        imageUrl: values.adType === "IMAGE" ? values.imageUrl.trim() : null,
        mobileImageUrl:
          values.adType === "IMAGE" ? values.mobileImageUrl.trim() || null : null,
        targetUrl: values.adType === "IMAGE" ? values.targetUrl.trim() : null,
        htmlContent: values.adType === "HTML" ? values.htmlContent : null,
      };

      if (mode === "create") {
        const created = await createAdvertisement(body);
        toast.success(`Advertisement "${created.name}" created.`);
        router.push("/admin/advertisements");
        router.refresh();
        return;
      }

      if (!advertisementId) throw new Error("Missing advertisement id.");
      const updated = await updateAdvertisement(advertisementId, body);
      reset(advertisementToFormValues(updated));
      toast.success("Advertisement saved.");
    } catch (err) {
      const fieldErrors = validationErrors(err);
      for (const [field, message] of Object.entries(fieldErrors)) {
        if (field in EMPTY_VALUES) {
          setError(field as keyof AdvertisementFormValues, { type: "server", message });
        }
      }
      toast.error(errorMessage(err, "Could not save the advertisement."));
    } finally {
      setSaving(false);
    }
  });

  async function handleDelete() {
    if (!advertisementId) return;
    try {
      await deleteAdvertisement(advertisementId);
      setDeleteOpen(false);
      toast.success("Advertisement deleted.");
      router.push("/admin/advertisements");
      router.refresh();
    } catch (err) {
      toast.error(errorMessage(err, "Could not delete the advertisement."));
      throw err;
    }
  }

  const pageTitle = mode === "create" ? "New advertisement" : "Edit advertisement";
  const pageDescription =
    mode === "create"
      ? "Add a sponsored placement for the homepage, article pages or video pages."
      : "Update creative, placement, schedule, and link behavior for this advertisement.";

  if (loading) {
    return (
      <div>
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <Skeleton className="h-8 w-60" />
            <Skeleton className="mt-2 h-4 w-96" />
          </div>
          <Skeleton className="h-10 w-36" />
        </div>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-6">
            <Skeleton className="h-72 rounded-2xl" />
            <Skeleton className="h-96 rounded-2xl" />
          </div>
          <div className="space-y-6">
            <Skeleton className="h-64 rounded-2xl" />
            <Skeleton className="h-32 rounded-2xl" />
          </div>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div>
        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight sm:text-[28px]">{pageTitle}</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">{pageDescription}</p>
        </div>
        <ErrorState
          title="Could not load this advertisement"
          message={loadError}
          onRetry={() => {
            setLoading(true);
            setReloadKey((key) => key + 1);
          }}
        />
      </div>
    );
  }

  const desktopPreview = isHttpUrl(imageUrl) ? imageUrl.trim() : "";
  const mobilePreview = isHttpUrl(mobileImageUrl) ? mobileImageUrl.trim() : "";

  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-[28px] sm:leading-tight">
            {pageTitle}
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            {pageDescription}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" asChild>
            <Link href="/admin/advertisements">
              <ArrowLeft className="h-4 w-4" />
              All advertisements
            </Link>
          </Button>
        </div>
      </div>

      <form
        onSubmit={onSubmit}
        noValidate
        className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]"
      >
        <div className="min-w-0 space-y-6">
          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
            <div className="mb-5 flex items-center gap-3">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-primary">
                <Megaphone className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-base font-semibold text-foreground">Campaign details</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Internal name and advertiser shown on the public ad label and in admin lists.
                </p>
              </div>
            </div>

            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="ad-name" className="mb-1.5 inline-block">
                    Name <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="ad-name"
                    placeholder="e.g. Summer sale banner"
                    aria-invalid={errors.name ? true : undefined}
                    {...register("name")}
                  />
                  <p className="mt-1.5 text-[11px] leading-4 text-muted-foreground">
                    Internal label for identifying this campaign.
                  </p>
                  <FieldError message={errors.name?.message} />
                </div>
                <div>
                  <Label htmlFor="ad-advertiser" className="mb-1.5 inline-block">
                    Advertiser name <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="ad-advertiser"
                    placeholder="e.g. Acme Corp"
                    aria-invalid={errors.advertiserName ? true : undefined}
                    {...register("advertiserName")}
                  />
                  <p className="mt-1.5 text-[11px] leading-4 text-muted-foreground">
                    Shown beside the Advertisement label for transparency.
                  </p>
                  <FieldError message={errors.advertiserName?.message} />
                </div>
              </div>

              <div>
                <Label htmlFor="ad-title" className="mb-1.5 inline-block">
                  Headline <span className="text-muted-foreground">(optional)</span>
                </Label>
                <Input
                  id="ad-title"
                  placeholder="Short display headline for the ad card"
                  aria-invalid={errors.title ? true : undefined}
                  {...register("title")}
                />
                <FieldError message={errors.title?.message} />
              </div>

              <div>
                <Label htmlFor="ad-description" className="mb-1.5 inline-block">
                  Description <span className="text-muted-foreground">(optional)</span>
                </Label>
                <Textarea
                  id="ad-description"
                  rows={3}
                  placeholder="One or two lines of supporting copy."
                  aria-invalid={errors.description ? true : undefined}
                  {...register("description")}
                />
                <FieldError message={errors.description?.message} />
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
            <div className="mb-5 flex items-center gap-3">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-primary">
                <ImageIcon className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-base font-semibold text-foreground">Placement and creative</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Choose where the ad appears and how its creative is delivered.
                </p>
              </div>
            </div>

            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="ad-placement" className="mb-1.5 inline-block">
                    Placement <span className="text-destructive">*</span>
                  </Label>
                  <Select
                    id="ad-placement"
                    aria-invalid={errors.placement ? true : undefined}
                    {...register("placement")}
                  >
                    {ADVERTISEMENT_PLACEMENT_GROUPS.map((group) => (
                      <optgroup key={group.label} label={group.label}>
                        {group.placements.map((placement) => (
                          <option key={placement.value} value={placement.value}>
                            {placement.label}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </Select>
                  <p className="mt-1.5 text-[11px] leading-4 text-muted-foreground">
                    Multiple active ads in one placement are ordered by display order.
                  </p>
                  <FieldError message={errors.placement?.message} />
                </div>

                <div>
                  <Label htmlFor="ad-type" className="mb-1.5 inline-block">
                    Creative type
                  </Label>
                  <Select id="ad-type" {...register("adType")}>
                    <option value="IMAGE">Image ad (recommended)</option>
                    <option value="HTML">HTML ad (sanitized)</option>
                  </Select>
                  <p className="mt-1.5 text-[11px] leading-4 text-muted-foreground">
                    Image ads use fixed aspect-ratio containers to prevent layout shift.
                  </p>
                </div>
              </div>

              {adType === "IMAGE" ? (
                <div className="space-y-5">
                  <div>
                    <Label htmlFor="ad-image-url" className="mb-1.5 inline-block">
                      Desktop image URL <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="ad-image-url"
                      type="url"
                      inputMode="url"
                      placeholder="https://example.com/banner-desktop.jpg"
                      aria-invalid={errors.imageUrl ? true : undefined}
                      {...register("imageUrl")}
                    />
                    <p className="mt-1.5 text-[11px] leading-4 text-muted-foreground">
                      Must be a direct http(s) image URL. Recommended ratio 3:1 for horizontal slots, 1:1 for sidebars.
                    </p>
                    <FieldError message={errors.imageUrl?.message} />
                  </div>

                  <div>
                    <Label htmlFor="ad-mobile-image-url" className="mb-1.5 inline-block">
                      Mobile image URL <span className="text-muted-foreground">(optional)</span>
                    </Label>
                    <Input
                      id="ad-mobile-image-url"
                      type="url"
                      inputMode="url"
                      placeholder="https://example.com/banner-mobile.jpg"
                      aria-invalid={errors.mobileImageUrl ? true : undefined}
                      {...register("mobileImageUrl")}
                    />
                    <p className="mt-1.5 text-[11px] leading-4 text-muted-foreground">
                      Used on screens up to 640px wide. Falls back to the desktop image when blank.
                    </p>
                    <FieldError message={errors.mobileImageUrl?.message} />
                  </div>

                  <div>
                    <Label htmlFor="ad-target-url" className="mb-1.5 inline-block">
                      Destination URL <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="ad-target-url"
                      type="url"
                      inputMode="url"
                      placeholder="https://example.com/landing-page"
                      aria-invalid={errors.targetUrl ? true : undefined}
                      {...register("targetUrl")}
                    />
                    <p className="mt-1.5 text-[11px] leading-4 text-muted-foreground">
                      Only http(s) destinations are allowed. Advertiser scripts are never executed.
                    </p>
                    <FieldError message={errors.targetUrl?.message} />
                  </div>

                  <div className="rounded-xl border border-border bg-background p-4">
                    <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Creative preview
                    </p>
                    <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_180px]">
                      <div className="min-w-0">
                        <p className="mb-1.5 text-[11px] font-medium text-muted-foreground">Desktop (3:1)</p>
                        <div className="aspect-[3/1] w-full overflow-hidden rounded-lg border border-border bg-muted">
                          {desktopPreview ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={desktopPreview}
                              alt="Desktop advertisement preview"
                              className="h-full w-full object-contain"
                            />
                          ) : (
                            <div className="grid h-full w-full place-items-center px-3 text-center text-[11px] text-muted-foreground">
                              Enter a valid image URL to preview
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="min-w-0">
                        <p className="mb-1.5 text-[11px] font-medium text-muted-foreground">Mobile (2:1)</p>
                        <div className="aspect-[2/1] w-full overflow-hidden rounded-lg border border-border bg-muted">
                          {mobilePreview || desktopPreview ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={mobilePreview || desktopPreview}
                              alt="Mobile advertisement preview"
                              className="h-full w-full object-contain"
                            />
                          ) : (
                            <div className="grid h-full w-full place-items-center px-2 text-center text-[10px] text-muted-foreground">
                              Desktop fallback
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div>
                  <Label htmlFor="ad-html-content" className="mb-1.5 inline-flex items-center gap-1.5">
                    <Code2 className="h-3.5 w-3.5 text-muted-foreground" />
                    HTML content <span className="text-destructive">*</span>
                  </Label>
                  <Textarea
                    id="ad-html-content"
                    rows={8}
                    className="font-mono text-xs"
                    placeholder='<p>Your sponsored message with a <a href="https://example.com">safe link</a>.</p>'
                    aria-invalid={errors.htmlContent ? true : undefined}
                    {...register("htmlContent")}
                  />
                  <p className="mt-1.5 text-[11px] leading-4 text-muted-foreground">
                    Sanitized server-side: only basic formatting, links and images are kept. Scripts, styles, iframes,
                    forms, event handlers and non-http(s) URLs are stripped. Links automatically receive safe target
                    and rel attributes.
                  </p>
                  <FieldError message={errors.htmlContent?.message} />
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="ad-display-order" className="mb-1.5 inline-block">
                    Display order
                  </Label>
                  <Input
                    id="ad-display-order"
                    type="number"
                    min={0}
                    max={100000}
                    step={1}
                    inputMode="numeric"
                    aria-invalid={errors.displayOrder ? true : undefined}
                    {...register("displayOrder")}
                  />
                  <p className="mt-1.5 text-[11px] leading-4 text-muted-foreground">
                    Lower numbers appear first within the same placement.
                  </p>
                  <FieldError message={errors.displayOrder?.message} />
                </div>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
            <h2 className="text-base font-semibold text-foreground">Schedule</h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Optional start and end dates. Ads are shown only while active and within this window.
            </p>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="ad-start-date" className="mb-1.5 inline-block">
                  Start date
                </Label>
                <Input
                  id="ad-start-date"
                  type="datetime-local"
                  aria-invalid={errors.startDate ? true : undefined}
                  {...register("startDate")}
                />
                <p className="mt-1.5 text-[11px] leading-4 text-muted-foreground">
                  Leave blank to start immediately once active.
                </p>
                <FieldError message={errors.startDate?.message} />
              </div>
              <div>
                <Label htmlFor="ad-end-date" className="mb-1.5 inline-block">
                  End date
                </Label>
                <Input
                  id="ad-end-date"
                  type="datetime-local"
                  aria-invalid={errors.endDate ? true : undefined}
                  {...register("endDate")}
                />
                <p className="mt-1.5 text-[11px] leading-4 text-muted-foreground">
                  Leave blank to keep running until deactivated.
                </p>
                <FieldError message={errors.endDate?.message} />
              </div>
            </div>
          </section>
        </div>

        <aside className="min-w-0 space-y-6">
          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <h2 className="text-base font-semibold text-foreground">Status</h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Inactive ads never appear publicly. Scheduled ads wait for their start date.
            </p>
            <div className="mt-4 space-y-2">
              <Label htmlFor="ad-status" className="mb-1.5 inline-block">
                Status
              </Label>
              <Select id="ad-status" aria-invalid={errors.status ? true : undefined} {...register("status")}>
                <option value="ACTIVE">Active</option>
                <option value="SCHEDULED">Scheduled</option>
                <option value="INACTIVE">Inactive</option>
              </Select>
              <p className="text-[11px] leading-4 text-muted-foreground">
                Active ads with a future start date are automatically shown as scheduled until that time.
              </p>
              <FieldError message={errors.status?.message} />
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <h2 className="text-base font-semibold text-foreground">Link behavior</h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Controls how outbound links open and how search engines treat them.
            </p>
            <div className="mt-4 space-y-3">
              <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background p-3">
                <div>
                  <p className="text-sm font-medium text-foreground">Open in new tab</p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    Adds target=&quot;_blank&quot; with noopener noreferrer.
                  </p>
                </div>
                <Controller
                  control={control}
                  name="openInNewTab"
                  render={({ field }) => (
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      aria-label="Open advertisement links in a new tab"
                      disabled={saving}
                    />
                  )}
                />
              </div>
              <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background p-3">
                <div>
                  <p className="text-sm font-medium text-foreground">Mark as sponsored</p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    Adds rel=&quot;sponsored nofollow&quot; and the Sponsored label.
                  </p>
                </div>
                <Controller
                  control={control}
                  name="relSponsored"
                  render={({ field }) => (
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      aria-label="Mark advertisement links as sponsored"
                      disabled={saving}
                    />
                  )}
                />
              </div>
            </div>
          </section>

          <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
            <Button type="submit" className="h-11 w-full" disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {saving
                ? mode === "create"
                  ? "Creating advertisement…"
                  : "Saving changes…"
                : mode === "create"
                  ? "Create advertisement"
                  : "Save changes"}
            </Button>
            {mode === "edit" ? (
              <Button
                type="button"
                variant="ghost"
                className="mt-2 w-full text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={() => setDeleteOpen(true)}
                disabled={saving}
              >
                <Trash2 className="h-4 w-4" />
                Delete advertisement
              </Button>
            ) : null}
          </div>
        </aside>
      </form>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete this advertisement?"
        description="This permanently removes the advertisement from the database and all public placements. This action cannot be undone."
        confirmLabel="Delete advertisement"
        onConfirm={handleDelete}
      />
    </div>
  );
}
