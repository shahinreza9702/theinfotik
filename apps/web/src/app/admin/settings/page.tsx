"use client";

import * as React from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileJson,
  Globe2,
  Info,
  Loader2,
  Mail,
  Megaphone,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Settings as SettingsIcon,
  ShieldCheck,
  Trash2,
  Type,
} from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { PageHeader } from "@/components/admin/PageHeader";
import { EmptyState, ErrorState } from "@/components/admin/States";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  apiFetch,
  errorMessage,
  formatDateTime,
  type SiteSettingItem,
  validationErrors,
} from "@/lib/api";
import { cn } from "@/lib/utils";

type SettingType = SiteSettingItem["type"];

const SETTING_TYPES: SettingType[] = ["STRING", "TEXT", "NUMBER", "BOOLEAN", "JSON"];
const KEY_PATTERN = /^[a-z0-9_.-]+$/;

interface KnownSetting {
  key: string;
  label: string;
  description: string;
  type: SettingType;
  defaultValue: string;
  placeholder?: string;
  maxLength?: number;
}

interface SettingGroup {
  id: string;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
  fields: KnownSetting[];
}

const GROUPS: SettingGroup[] = [
  {
    id: "general",
    title: "Site identity",
    description: "The publication name, tagline and default search metadata.",
    icon: Globe2,
    accent: "bg-primary/10 text-primary",
    fields: [
      {
        key: "site_title",
        label: "Site title",
        description: "Shown in the header, browser titles and social cards.",
        type: "STRING",
        defaultValue: "TheInfotik",
        placeholder: "TheInfotik",
        maxLength: 120,
      },
      {
        key: "site_tagline",
        label: "Tagline",
        description: "Short positioning line displayed near the logo.",
        type: "STRING",
        defaultValue: "Your source of information",
        placeholder: "Your source of information",
        maxLength: 160,
      },
      {
        key: "site_description",
        label: "Meta description",
        description: "Default description used for search engines and link previews.",
        type: "TEXT",
        defaultValue:
          "Read the latest news from Bangladesh and around the world - technology, business, sports, politics, science and lifestyle.",
        placeholder: "Describe what readers can expect from the publication",
        maxLength: 500,
      },
      {
        key: "site_keywords",
        label: "Keywords",
        description: "Comma-separated topics used as default page keywords.",
        type: "STRING",
        defaultValue: "Bangladesh news, technology, business, sports, TheInfotik",
        placeholder: "news, technology, business",
        maxLength: 300,
      },
    ],
  },
  {
    id: "newsletter",
    title: "Newsletter",
    description: "Copy for the newsletter signup section on the public site.",
    icon: Mail,
    accent: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
    fields: [
      {
        key: "newsletter_title",
        label: "Newsletter heading",
        description: "Headline inviting readers to subscribe.",
        type: "STRING",
        defaultValue: "Stay informed with TheInfoTik",
        placeholder: "Stay informed with TheInfoTik",
        maxLength: 140,
      },
      {
        key: "newsletter_description",
        label: "Newsletter description",
        description: "Supporting text shown under the newsletter heading.",
        type: "TEXT",
        defaultValue: "Get the day's top stories delivered to your inbox every morning.",
        placeholder: "Describe the newsletter",
        maxLength: 500,
      },
    ],
  },
  {
    id: "contact",
    title: "Contact details",
    description: "How readers can reach the newsroom or advertising desk.",
    icon: Megaphone,
    accent: "bg-violet-500/10 text-violet-600 dark:text-violet-400",
    fields: [
      {
        key: "contact_email",
        label: "Contact email",
        description: "Primary contact address shown on the contact page.",
        type: "STRING",
        defaultValue: "news@theinfotik.example",
        placeholder: "news@example.com",
        maxLength: 160,
      },
      {
        key: "contact_phone",
        label: "Contact phone",
        description: "Phone number for tips and inquiries.",
        type: "STRING",
        defaultValue: "+880 2 1000 0000",
        placeholder: "+880 2 1000 0000",
        maxLength: 60,
      },
      {
        key: "contact_address",
        label: "Office address",
        description: "Postal address shown in the footer and contact page.",
        type: "TEXT",
        defaultValue: "14 Dhanmondi Avenue, Dhaka 1209, Bangladesh",
        placeholder: "Street, city, country",
        maxLength: 300,
      },
    ],
  },
  {
    id: "display",
    title: "Monetization & footer",
    description: "Advertising visibility and the footer statement.",
    icon: SettingsIcon,
    accent: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
    fields: [
      {
        key: "ads_enabled",
        label: "Display ads",
        description: "Toggle advertising slots across the public site.",
        type: "BOOLEAN",
        defaultValue: "true",
      },
      {
        key: "footer_text",
        label: "Footer text",
        description: "Short statement displayed in the site footer.",
        type: "TEXT",
        defaultValue: "Headlines from Bangladesh and around the world - reported daily.",
        placeholder: "Footer statement",
        maxLength: 300,
      },
    ],
  },
];

const KNOWN_SETTINGS: Record<string, KnownSetting & { groupId: string }> = Object.fromEntries(
  GROUPS.flatMap((group) =>
    group.fields.map((field) => [field.key, { ...field, groupId: group.id }] as const)
  )
);

const KNOWN_KEYS = Object.keys(KNOWN_SETTINGS);

const TYPE_LABELS: Record<SettingType, string> = {
  STRING: "Text",
  TEXT: "Long text",
  NUMBER: "Number",
  BOOLEAN: "Boolean",
  JSON: "JSON",
};

function validateSettingValue(value: string, type: SettingType): string | null {
  if (value.length > 5000) return "Value must be 5000 characters or fewer.";
  if (type === "NUMBER") {
    if (value.trim() === "" || !Number.isFinite(Number(value))) {
      return "Enter a valid number.";
    }
  }
  if (type === "BOOLEAN" && !["true", "false"].includes(value)) {
    return "Choose true or false.";
  }
  if (type === "JSON" && value.trim()) {
    try {
      JSON.parse(value);
    } catch {
      return "Enter valid JSON.";
    }
  }
  return null;
}

function isValidKey(key: string): boolean {
  return key.length >= 2 && key.length <= 80 && KEY_PATTERN.test(key);
}

function buildMerged(
  rows: SiteSettingItem[]
): {
  values: Record<string, string>;
  types: Record<string, SettingType>;
  order: string[];
  persisted: Set<string>;
  meta: Record<string, SiteSettingItem>;
} {
  const values: Record<string, string> = {};
  const types: Record<string, SettingType> = {};
  const persisted = new Set<string>();
  const meta: Record<string, SiteSettingItem> = {};
  const extra: string[] = [];

  for (const key of KNOWN_KEYS) {
    const known = KNOWN_SETTINGS[key];
    values[key] = known.defaultValue;
    types[key] = known.type;
  }

  for (const row of rows) {
    if (!KNOWN_SETTINGS[row.key] && !extra.includes(row.key)) {
      values[row.key] = row.value;
      types[row.key] = row.type;
      extra.push(row.key);
    } else if (KNOWN_SETTINGS[row.key]) {
      values[row.key] = row.value;
      types[row.key] = row.type;
    }
    persisted.add(row.key);
    meta[row.key] = row;
  }

  return { values, types, order: [...KNOWN_KEYS, ...extra], persisted, meta };
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="mt-1.5 flex items-start gap-1.5 text-xs font-medium text-destructive" role="alert">
      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <span>{message}</span>
    </p>
  );
}

function SettingControl({
  id,
  type,
  value,
  onChange,
  disabled,
  placeholder,
  maxLength,
}: {
  id: string;
  type: SettingType;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  placeholder?: string;
  maxLength?: number;
}) {
  if (type === "BOOLEAN") {
    return (
      <Select
        id={id}
        value={value === "false" ? "false" : "true"}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
      >
        <option value="true">Enabled (true)</option>
        <option value="false">Disabled (false)</option>
      </Select>
    );
  }

  if (type === "TEXT" || type === "JSON") {
    return (
      <Textarea
        id={id}
        rows={type === "JSON" ? 5 : 3}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        maxLength={maxLength ?? 5000}
        disabled={disabled}
        className={type === "JSON" ? "font-mono text-xs" : undefined}
      />
    );
  }

  return (
    <Input
      id={id}
      type={type === "NUMBER" ? "number" : "text"}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      maxLength={maxLength ?? 5000}
      disabled={disabled}
    />
  );
}

export default function AdminSettingsPage() {
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState("");
  const [reloadKey, setReloadKey] = React.useState(0);

  const [order, setOrder] = React.useState<string[]>(KNOWN_KEYS);
  const [values, setValues] = React.useState<Record<string, string>>({});
  const [initialValues, setInitialValues] = React.useState<Record<string, string>>({});
  const [types, setTypes] = React.useState<Record<string, SettingType>>({});
  const [persisted, setPersisted] = React.useState<Set<string>>(new Set());
  const [meta, setMeta] = React.useState<Record<string, SiteSettingItem>>({});
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});

  const [saving, setSaving] = React.useState(false);
  const [deletingKey, setDeletingKey] = React.useState<string | null>(null);

  const [newKey, setNewKey] = React.useState("");
  const [newType, setNewType] = React.useState<SettingType>("STRING");
  const [newValue, setNewValue] = React.useState("");
  const [addError, setAddError] = React.useState("");

  React.useEffect(() => {
    let active = true;
    apiFetch<SiteSettingItem[]>("/settings")
      .then((payload) => {
        if (!active) return;
        const merged = buildMerged(payload.data ?? []);
        setOrder(merged.order);
        setValues(merged.values);
        setInitialValues(merged.values);
        setTypes(merged.types);
        setPersisted(merged.persisted);
        setMeta(merged.meta);
        setFieldErrors({});
        setLoadError("");
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(errorMessage(err, "Could not load site settings."));
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  function reload() {
    setLoading(true);
    setLoadError("");
    setReloadKey((key) => key + 1);
  }

  const dirtyKeys = React.useMemo(
    () => order.filter((key) => (values[key] ?? "") !== (initialValues[key] ?? "")),
    [order, values, initialValues]
  );
  const dirtySet = React.useMemo(() => new Set(dirtyKeys), [dirtyKeys]);

  const customKeys = React.useMemo(
    () => order.filter((key) => !KNOWN_SETTINGS[key]),
    [order]
  );

  function updateValue(key: string, value: string) {
    setValues((previous) => ({ ...previous, [key]: value }));
    setFieldErrors((previous) => {
      if (!previous[key]) return previous;
      const next = { ...previous };
      delete next[key];
      return next;
    });
  }

  function resetKey(key: string) {
    setValues((previous) => ({ ...previous, [key]: initialValues[key] ?? "" }));
    setFieldErrors((previous) => {
      if (!previous[key]) return previous;
      const next = { ...previous };
      delete next[key];
      return next;
    });
  }

  function discardAll() {
    setValues({ ...initialValues });
    setFieldErrors({});
  }

  function handleAddSetting(event: React.FormEvent) {
    event.preventDefault();
    const key = newKey.trim().toLowerCase();
    if (!isValidKey(key)) {
      setAddError("Key must be 2–80 characters using lowercase letters, numbers, dots, underscores or hyphens.");
      return;
    }
    if (order.includes(key)) {
      setAddError("A setting with this key already exists below.");
      return;
    }
    const valueError = validateSettingValue(newValue, newType);
    if (valueError) {
      setAddError(valueError);
      return;
    }
    setOrder((previous) => [...previous, key]);
    setValues((previous) => ({ ...previous, [key]: newValue }));
    setTypes((previous) => ({ ...previous, [key]: newType }));
    setNewKey("");
    setNewValue("");
    setNewType("STRING");
    setAddError("");
    toast.success(`Setting "${key}" added. Save changes to persist it.`);
  }

  async function handleSave() {
    if (saving || dirtyKeys.length === 0) return;
    const errors: Record<string, string> = {};
    for (const key of dirtyKeys) {
      if (!isValidKey(key)) errors[key] = "Invalid setting key.";
      const valueError = validateSettingValue(values[key] ?? "", types[key] ?? "STRING");
      if (valueError) errors[key] = valueError;
    }
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      toast.error("Fix the highlighted settings before saving.");
      return;
    }

    setSaving(true);
    try {
      const payload = dirtyKeys.map((key) => ({
        key,
        value: values[key] ?? "",
        type: types[key] ?? "STRING",
      }));
      const response = await apiFetch<SiteSettingItem[]>("/settings", {
        method: "PATCH",
        body: { settings: payload },
      });
      const updatedRows = response.data ?? [];
      setInitialValues((previous) => {
        const next = { ...previous };
        for (const entry of payload) next[entry.key] = entry.value;
        return next;
      });
      setPersisted((previous) => {
        const next = new Set(previous);
        for (const entry of payload) next.add(entry.key);
        return next;
      });
      setMeta((previous) => {
        const next = { ...previous };
        for (const row of updatedRows) next[row.key] = row;
        return next;
      });
      setFieldErrors({});
      toast.success(
        `${payload.length} setting${payload.length === 1 ? "" : "s"} saved. Public pages update on their next load.`
      );
    } catch (err) {
      const serverErrors = validationErrors(err);
      if (Object.keys(serverErrors).length > 0) setFieldErrors(serverErrors);
      toast.error(errorMessage(err, "Could not save the settings."));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deletingKey) return;
    const key = deletingKey;
    try {
      await apiFetch(`/settings/${encodeURIComponent(key)}`, { method: "DELETE" });
      setPersisted((previous) => {
        const next = new Set(previous);
        next.delete(key);
        return next;
      });
      setMeta((previous) => {
        const next = { ...previous };
        delete next[key];
        return next;
      });
      if (KNOWN_SETTINGS[key]) {
        const fallback = KNOWN_SETTINGS[key].defaultValue;
        setValues((previous) => ({ ...previous, [key]: fallback }));
        setInitialValues((previous) => ({ ...previous, [key]: fallback }));
      } else {
        setOrder((previous) => previous.filter((entry) => entry !== key));
        setValues((previous) => {
          const next = { ...previous };
          delete next[key];
          return next;
        });
        setInitialValues((previous) => {
          const next = { ...previous };
          delete next[key];
          return next;
        });
        setTypes((previous) => {
          const next = { ...previous };
          delete next[key];
          return next;
        });
      }
      setDeletingKey(null);
      toast.success(
        KNOWN_SETTINGS[key]
          ? `Saved value for "${key}" deleted — showing the default until saved again.`
          : `Setting "${key}" deleted.`
      );
    } catch (err) {
      toast.error(errorMessage(err, "Could not delete the setting."));
      throw err;
    }
  }

  if (loading) {
    return (
      <div>
        <div className="mb-6">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="mt-2 h-4 w-96" />
        </div>
        <div className="space-y-6">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
              <div className="flex items-center gap-3">
                <Skeleton className="h-9 w-9 rounded-xl" />
                <div className="space-y-1.5">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-3 w-64" />
                </div>
              </div>
              <div className="mt-5 grid gap-5 sm:grid-cols-2">
                {Array.from({ length: 4 }).map((__, fieldIndex) => (
                  <div key={fieldIndex} className="space-y-2">
                    <Skeleton className="h-3.5 w-28" />
                    <Skeleton className="h-10 w-full rounded-lg" />
                    <Skeleton className="h-3 w-48" />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div>
        <PageHeader title="Site settings" description="Configure publication details, newsletter copy and contact information." />
        <ErrorState title="Settings unavailable" message={loadError} onRetry={reload} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Site settings"
        description="Configure publication identity, newsletter copy, contact details and display options for the public site."
        actions={
          <>
            <Button variant="outline" onClick={reload} disabled={saving || loading}>
              <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
              Reload
            </Button>
            <Button variant="outline" onClick={discardAll} disabled={saving || dirtyKeys.length === 0}>
              <RotateCcw className="h-4 w-4" />
              Discard changes
            </Button>
            <Button onClick={() => void handleSave()} disabled={saving || dirtyKeys.length === 0}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {saving
                ? "Saving…"
                : dirtyKeys.length > 0
                  ? `Save changes (${dirtyKeys.length})`
                  : "Save changes"}
            </Button>
          </>
        }
      />

      <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-primary/20 bg-primary/5 px-4 py-3 text-xs leading-relaxed text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <p className="inline-flex items-start gap-2">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
          Settings are read by the public site. Changes are audited and take effect the next time a public page
          loads. Deleting a known setting restores its built-in default.
        </p>
        {dirtyKeys.length > 0 ? (
          <Badge variant="warning" className="shrink-0">
            {dirtyKeys.length} unsaved {dirtyKeys.length === 1 ? "change" : "changes"}
          </Badge>
        ) : (
          <Badge variant="success" className="shrink-0">
            <CheckCircle2 className="h-3 w-3" />
            All changes saved
          </Badge>
        )}
      </div>

      <div className="space-y-6">
        {GROUPS.map((group) => {
          const Icon = group.icon;
          return (
            <section
              key={group.id}
              className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6"
            >
              <div className="flex items-start gap-3">
                <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-xl", group.accent)}>
                  <Icon className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-base font-semibold text-foreground">{group.title}</h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">{group.description}</p>
                </div>
              </div>

              <div className="mt-5 grid gap-5 lg:grid-cols-2">
                {group.fields.map((field) => {
                  const id = `setting-${field.key}`;
                  const value = values[field.key] ?? "";
                  const isDirty = dirtySet.has(field.key);
                  const isPersisted = persisted.has(field.key);
                  const rowMeta = meta[field.key];
                  const error = fieldErrors[field.key];
                  return (
                    <div key={field.key} className={field.type === "TEXT" ? "lg:col-span-2" : undefined}>
                      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                        <Label htmlFor={id} className="inline-flex items-center gap-1.5">
                          {field.label}
                          {isDirty ? (
                            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" title="Unsaved change" />
                          ) : null}
                        </Label>
                        <div className="flex items-center gap-1.5">
                          <Badge variant="outline" className="text-[10px]">
                            {TYPE_LABELS[types[field.key] ?? field.type]}
                          </Badge>
                          {!isPersisted ? (
                            <Badge variant="secondary" className="text-[10px]">
                              Built-in default
                            </Badge>
                          ) : null}
                          {isDirty ? (
                            <button
                              type="button"
                              onClick={() => resetKey(field.key)}
                              className="text-[11px] font-semibold text-primary transition-colors hover:text-primary/80"
                            >
                              Undo
                            </button>
                          ) : null}
                        </div>
                      </div>

                      <SettingControl
                        id={id}
                        type={types[field.key] ?? field.type}
                        value={value}
                        onChange={(next) => updateValue(field.key, next)}
                        disabled={saving}
                        placeholder={field.placeholder}
                        maxLength={types[field.key] === "TEXT" || types[field.key] === "JSON" ? 5000 : field.maxLength}
                      />
                      <div className="mt-1.5 flex items-start justify-between gap-3">
                        <p className="text-[11px] leading-4 text-muted-foreground">
                          {field.description}{" "}
                          <span className="font-mono text-[10px] text-muted-foreground/70">{field.key}</span>
                        </p>
                        {(types[field.key] ?? field.type) !== "BOOLEAN" ? (
                          <span className="shrink-0 text-[10px] tabular-nums text-muted-foreground">
                            {value.length}/5000
                          </span>
                        ) : null}
                      </div>
                      {rowMeta?.editor || rowMeta?.updatedAt ? (
                        <p className="mt-1 text-[10px] text-muted-foreground/80">
                          Last saved{rowMeta.editor ? ` by ${rowMeta.editor.name}` : ""}
                          {rowMeta.updatedAt ? ` · ${formatDateTime(rowMeta.updatedAt)}` : ""}
                        </p>
                      ) : null}
                      <FieldError message={error} />

                      {isPersisted ? (
                        <div className="mt-2">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-[11px] text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                            onClick={() => setDeletingKey(field.key)}
                            disabled={saving}
                          >
                            <Trash2 className="h-3 w-3" />
                            Delete saved value
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}

        <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
          <div className="flex items-start gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-slate-500/10 text-slate-600 dark:text-slate-300">
              <FileJson className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-foreground">Custom settings</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Additional key/value settings stored in the database and available to the public site.
              </p>
            </div>
          </div>

          {customKeys.length === 0 ? (
            <div className="mt-5">
              <EmptyState
                className="border-dashed bg-muted/20 py-8"
                icon={Type}
                title="No custom settings yet"
                description="Add a custom key below if a new theme or integration needs configuration."
              />
            </div>
          ) : (
            <div className="mt-5 space-y-4">
              {customKeys.map((key) => {
                const id = `setting-${key}`;
                const value = values[key] ?? "";
                const isDirty = dirtySet.has(key);
                const error = fieldErrors[key];
                const rowMeta = meta[key];
                return (
                  <div key={key} className="rounded-xl border border-border bg-background p-4">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Label htmlFor={id} className="font-mono text-xs">
                          {key}
                        </Label>
                        <Badge variant="outline" className="text-[10px]">
                          {TYPE_LABELS[types[key] ?? "STRING"]}
                        </Badge>
                        {isDirty ? (
                          <Badge variant="warning" className="text-[10px]">
                            Unsaved
                          </Badge>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-1">
                        {isDirty ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-[11px]"
                            onClick={() => resetKey(key)}
                          >
                            Undo
                          </Button>
                        ) : null}
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-destructive hover:bg-destructive/10 hover:text-destructive"
                          onClick={() => {
                            if (persisted.has(key)) setDeletingKey(key);
                            else {
                              setOrder((previous) => previous.filter((entry) => entry !== key));
                              setValues((previous) => {
                                const next = { ...previous };
                                delete next[key];
                                return next;
                              });
                              setInitialValues((previous) => {
                                const next = { ...previous };
                                delete next[key];
                                return next;
                              });
                              setTypes((previous) => {
                                const next = { ...previous };
                                delete next[key];
                                return next;
                              });
                            }
                          }}
                          disabled={saving}
                          title={persisted.has(key) ? "Delete setting" : "Remove unsaved setting"}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          {persisted.has(key) ? "Delete" : "Remove"}
                        </Button>
                      </div>
                    </div>
                    <SettingControl
                      id={id}
                      type={types[key] ?? "STRING"}
                      value={value}
                      onChange={(next) => updateValue(key, next)}
                      disabled={saving}
                    />
                    <div className="mt-1 flex items-center justify-between gap-3">
                      <p className="text-[10px] text-muted-foreground">
                        {rowMeta?.editor ? `Saved by ${rowMeta.editor.name}` : "Custom setting"}
                        {rowMeta?.updatedAt ? ` · ${formatDateTime(rowMeta.updatedAt)}` : ""}
                      </p>
                      {(types[key] ?? "STRING") !== "BOOLEAN" ? (
                        <span className="text-[10px] tabular-nums text-muted-foreground">
                          {value.length}/5000
                        </span>
                      ) : null}
                    </div>
                    <FieldError message={error} />
                  </div>
                );
              })}
            </div>
          )}

          <form
            onSubmit={handleAddSetting}
            noValidate
            className="mt-6 rounded-xl border border-dashed border-border bg-muted/20 p-4"
          >
            <div className="flex items-center gap-2">
              <Plus className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-semibold text-foreground">Add a setting</h3>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,1fr)_180px]">
              <div>
                <Label htmlFor="new-setting-key" className="mb-1.5 inline-block">
                  Key
                </Label>
                <Input
                  id="new-setting-key"
                  value={newKey}
                  onChange={(event) => {
                    setNewKey(event.target.value);
                    setAddError("");
                  }}
                  placeholder="e.g. social_twitter_url"
                  autoCapitalize="none"
                  spellCheck={false}
                  className="font-mono text-xs"
                  disabled={saving}
                />
                <p className="mt-1.5 text-[11px] text-muted-foreground">
                  2–80 lowercase letters, numbers, dots, underscores or hyphens.
                </p>
              </div>
              <div>
                <Label htmlFor="new-setting-type" className="mb-1.5 inline-block">
                  Type
                </Label>
                <Select
                  id="new-setting-type"
                  value={newType}
                  onChange={(event) => setNewType(event.target.value as SettingType)}
                  disabled={saving}
                >
                  {SETTING_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {TYPE_LABELS[type]}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
            <div className="mt-4">
              <Label htmlFor="new-setting-value" className="mb-1.5 inline-block">
                Value
              </Label>
              <SettingControl
                id="new-setting-value"
                type={newType}
                value={newValue}
                onChange={(next) => {
                  setNewValue(next);
                  setAddError("");
                }}
                disabled={saving}
                placeholder="Setting value"
              />
            </div>
            {addError ? <FieldError message={addError} /> : null}
            <div className="mt-4 flex justify-end">
              <Button type="submit" variant="outline" disabled={saving}>
                <Plus className="h-4 w-4" />
                Add setting
              </Button>
            </div>
          </form>
        </section>
      </div>

      <div className="mt-6 flex flex-col-reverse gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <ShieldCheck className="h-3.5 w-3.5" />
          Only Admins and Super Admins can view or change site settings. Every save is written to the audit trail.
        </p>
        <Button onClick={() => void handleSave()} disabled={saving || dirtyKeys.length === 0}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {saving ? "Saving…" : dirtyKeys.length > 0 ? `Save changes (${dirtyKeys.length})` : "Save changes"}
        </Button>
      </div>

      <ConfirmDialog
        open={Boolean(deletingKey)}
        onOpenChange={(open) => {
          if (!open) setDeletingKey(null);
        }}
        title={deletingKey ? `Delete "${deletingKey}"?` : "Delete setting?"}
        description={
          deletingKey && KNOWN_SETTINGS[deletingKey]
            ? "The saved database value will be removed and the built-in default will be shown instead. This cannot be undone."
            : "This permanently removes the custom setting from the database. This action cannot be undone."
        }
        confirmLabel="Delete setting"
        onConfirm={handleDelete}
      />
    </div>
  );
}
