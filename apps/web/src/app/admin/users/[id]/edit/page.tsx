"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Save,
  ShieldCheck,
  UserCheck,
  UserRound,
  UserX,
} from "lucide-react";
import { toast } from "sonner";
import { useAdminUser } from "@/components/admin/admin-context";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { ErrorState } from "@/components/admin/States";
import { RoleBadge } from "@/components/admin/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  apiFetch,
  errorMessage,
  formatDateTime,
  type Role,
  type User,
  validationErrors,
} from "@/lib/api";
import { ROLE_DESCRIPTIONS, ROLE_LABELS } from "@/lib/admin";
import { cn } from "@/lib/utils";

const ROLES: Role[] = ["SUPER_ADMIN", "ADMIN", "EDITOR", "AUTHOR", "MODERATOR", "READER"];

const profileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters.")
    .max(80, "Name must be 80 characters or fewer."),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_]{3,30}$/, "Username must be 3–30 characters using lowercase letters, numbers or underscores."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Enter a valid email address.")
    .max(120, "Email must be 120 characters or fewer."),
  bio: z.string().trim().max(500, "Bio must be 500 characters or fewer."),
});

type ProfileValues = z.infer<typeof profileSchema>;

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="mt-1.5 flex items-start gap-1.5 text-xs font-medium text-destructive" role="alert">
      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <span>{message}</span>
    </p>
  );
}

function passwordChecks(password: string) {
  return [
    { label: "8–72 characters", ok: password.length >= 8 && password.length <= 72 },
    { label: "Uppercase letter", ok: /[A-Z]/.test(password) },
    { label: "Lowercase letter", ok: /[a-z]/.test(password) },
    { label: "Number", ok: /[0-9]/.test(password) },
  ];
}

export default function AdminUserEditPage() {
  const params = useParams<{ id: string | string[] }>();
  const userId = Array.isArray(params.id) ? params.id[0] : params.id;
  const currentUser = useAdminUser();
  const isSuperAdmin = currentUser.role === "SUPER_ADMIN";

  const [account, setAccount] = React.useState<User | null>(null);
  const [loading, setLoading] = React.useState(Boolean(userId));
  const [loadError, setLoadError] = React.useState(userId ? "" : "User not found.");
  const [reloadKey, setReloadKey] = React.useState(0);

  const [saving, setSaving] = React.useState(false);
  const [roleValue, setRoleValue] = React.useState<Role>("READER");
  const [pendingRole, setPendingRole] = React.useState<Role | null>(null);
  const [roleSaving, setRoleSaving] = React.useState(false);

  const [pendingActive, setPendingActive] = React.useState<boolean | null>(null);
  const [activeSaving, setActiveSaving] = React.useState(false);

  const [resetOpen, setResetOpen] = React.useState(false);
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [resetError, setResetError] = React.useState("");
  const [resetting, setResetting] = React.useState(false);

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isDirty },
  } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    mode: "onTouched",
    defaultValues: { name: "", username: "", email: "", bio: "" },
  });

  const bioValue = useWatch({ control, name: "bio" });

  React.useEffect(() => {
    if (!userId) return;
    let active = true;
    apiFetch<{ user: User }>(`/users/${encodeURIComponent(userId)}`)
      .then((payload) => {
        if (!active) return;
        const found = payload.data.user;
        setAccount(found);
        setRoleValue(found.role);
        reset({
          name: found.name,
          username: found.username,
          email: found.email ?? "",
          bio: found.bio ?? "",
        });
        setLoadError("");
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(errorMessage(err, "Could not load this user."));
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [userId, reset, reloadKey]);

  const isSelf = account?.id === currentUser.id;
  const isActive = account?.isActive !== false;

  const onSubmit = handleSubmit(async (values) => {
    if (!userId) return;
    setSaving(true);
    try {
      const payload = await apiFetch<{ user: User }>(`/users/${encodeURIComponent(userId)}`, {
        method: "PATCH",
        body: {
          name: values.name,
          username: values.username,
          email: values.email,
          bio: values.bio || null,
        },
      });
      const updated = payload.data.user;
      setAccount(updated);
      reset({
        name: updated.name,
        username: updated.username,
        email: updated.email ?? "",
        bio: updated.bio ?? "",
      });
      toast.success("User profile saved.");
    } catch (err) {
      const fieldErrors = validationErrors(err);
      for (const [field, message] of Object.entries(fieldErrors)) {
        if (field in profileSchema.shape) {
          setError(field as keyof ProfileValues, { type: "server", message });
        }
      }
      toast.error(errorMessage(err, "Could not save the user."));
    } finally {
      setSaving(false);
    }
  });

  async function handleRoleChange() {
    if (!pendingRole || !userId || roleSaving) return;
    setRoleSaving(true);
    try {
      const payload = await apiFetch<{ user: User }>(`/users/${encodeURIComponent(userId)}/role`, {
        method: "PATCH",
        body: { role: pendingRole },
      });
      const updated = payload.data.user;
      setAccount((previous) => (previous ? { ...previous, ...updated } : updated));
      setRoleValue(updated.role);
      toast.success(`Role changed to ${ROLE_LABELS[updated.role]}.`);
      setPendingRole(null);
    } catch (err) {
      toast.error(errorMessage(err, "Could not change the role."));
      throw err;
    } finally {
      setRoleSaving(false);
    }
  }

  async function handleActiveToggle() {
    if (pendingActive === null || !userId || activeSaving) return;
    setActiveSaving(true);
    try {
      const payload = await apiFetch<{ user: User }>(`/users/${encodeURIComponent(userId)}`, {
        method: "PATCH",
        body: { isActive: pendingActive },
      });
      const updated = payload.data.user;
      setAccount((previous) => (previous ? { ...previous, ...updated } : updated));
      toast.success(pendingActive ? "User activated." : "User deactivated.");
      setPendingActive(null);
    } catch (err) {
      toast.error(errorMessage(err, "Could not update the account status."));
      throw err;
    } finally {
      setActiveSaving(false);
    }
  }

  async function handleResetPassword(event: React.FormEvent) {
    event.preventDefault();
    if (!userId || resetting) return;
    setResetError("");
    const checks = passwordChecks(newPassword);
    if (!checks.every((check) => check.ok)) {
      setResetError("The new password does not meet all requirements below.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setResetError("The password confirmation does not match.");
      return;
    }
    setResetting(true);
    try {
      await apiFetch(`/users/${encodeURIComponent(userId)}/reset-password`, {
        method: "POST",
        body: { newPassword },
      });
      toast.success(`Password reset for ${account?.name ?? "the user"}. Share it securely.`);
      setResetOpen(false);
      setNewPassword("");
      setConfirmPassword("");
      setShowPassword(false);
    } catch (err) {
      const fieldErrors = validationErrors(err);
      setResetError(Object.values(fieldErrors)[0] ?? errorMessage(err, "Could not reset the password."));
    } finally {
      setResetting(false);
    }
  }

  function closeResetDialog(open: boolean) {
    if (open || resetting) return;
    setResetOpen(false);
    setNewPassword("");
    setConfirmPassword("");
    setResetError("");
    setShowPassword(false);
  }

  if (loading) {
    return (
      <div>
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <Skeleton className="h-8 w-48" />
            <Skeleton className="mt-2 h-4 w-72" />
          </div>
          <Skeleton className="h-10 w-28" />
        </div>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <Skeleton className="h-[420px] rounded-2xl" />
          <div className="space-y-6">
            <Skeleton className="h-40 rounded-2xl" />
            <Skeleton className="h-48 rounded-2xl" />
            <Skeleton className="h-36 rounded-2xl" />
          </div>
        </div>
      </div>
    );
  }

  if (loadError || !account) {
    return (
      <div>
        <div className="mb-6 flex items-center gap-3">
          <Button variant="outline" size="icon" asChild>
            <Link href="/admin/users" aria-label="Back to users">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-[28px]">Edit user</h1>
            <p className="mt-1 text-sm text-muted-foreground">Account details and permissions.</p>
          </div>
        </div>
        <ErrorState
          title="Could not load this user"
          message={loadError || "User not found."}
          onRetry={() => {
            setLoading(true);
            setReloadKey((key) => key + 1);
          }}
        />
      </div>
    );
  }

  const checks = passwordChecks(newPassword);

  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-start gap-3">
          <Button variant="outline" size="icon" asChild className="mt-0.5 shrink-0">
            <Link href="/admin/users" aria-label="Back to users">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-bold tracking-tight text-foreground sm:text-[28px] sm:leading-tight">
              {account.name}
              {isSelf ? <span className="ml-2 text-sm font-medium text-muted-foreground">(you)</span> : null}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              @{account.username} · Edit profile, role, account status and password.
            </p>
          </div>
        </div>
        <Button variant="outline" asChild>
          <Link href={`/author/${encodeURIComponent(account.username)}`} target="_blank" rel="noopener noreferrer">
            <Eye className="h-4 w-4" />
            View author page
          </Link>
        </Button>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <form onSubmit={onSubmit} noValidate className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
          <div className="mb-5 flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-primary">
              <UserRound className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-foreground">Profile information</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Basic account details visible on public author pages.
              </p>
            </div>
          </div>

          <div className="space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <Label htmlFor="user-name" className="mb-1.5 inline-block">
                  Full name <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="user-name"
                  placeholder="Full name"
                  aria-invalid={errors.name ? true : undefined}
                  {...register("name")}
                />
                <FieldError message={errors.name?.message} />
              </div>
              <div>
                <Label htmlFor="user-username" className="mb-1.5 inline-block">
                  Username <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="user-username"
                  placeholder="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  aria-invalid={errors.username ? true : undefined}
                  {...register("username")}
                />
                <p className="mt-1.5 text-[11px] leading-4 text-muted-foreground">
                  3–30 characters: lowercase letters, numbers, underscores.
                </p>
                <FieldError message={errors.username?.message} />
              </div>
            </div>

            <div>
              <Label htmlFor="user-email" className="mb-1.5 inline-block">
                Email address <span className="text-destructive">*</span>
              </Label>
              <Input
                id="user-email"
                type="email"
                autoComplete="off"
                placeholder="name@example.com"
                aria-invalid={errors.email ? true : undefined}
                {...register("email")}
              />
              <FieldError message={errors.email?.message} />
            </div>

            <div>
              <Label htmlFor="user-bio" className="mb-1.5 inline-block">
                Bio
              </Label>
              <Textarea
                id="user-bio"
                rows={4}
                maxLength={500}
                placeholder="Short biography shown on the author page"
                aria-invalid={errors.bio ? true : undefined}
                {...register("bio")}
              />
              <div className="mt-1 flex justify-end text-[11px] text-muted-foreground">
                {(bioValue ?? "").length}/500
              </div>
              <FieldError message={errors.bio?.message} />
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-end gap-2 border-t border-border pt-5">
            <Button
              type="button"
              variant="outline"
              disabled={saving || !isDirty}
              onClick={() =>
                reset({
                  name: account.name,
                  username: account.username,
                  email: account.email ?? "",
                  bio: account.bio ?? "",
                })
              }
            >
              Discard changes
            </Button>
            <Button type="submit" disabled={saving || !isDirty}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {saving ? "Saving…" : "Save profile"}
            </Button>
          </div>
        </form>

        <aside className="space-y-6">
          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-foreground">Account status</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">Control whether this user can sign in.</p>
              </div>
              <Badge variant={isActive ? "success" : "destructive"}>{isActive ? "Active" : "Inactive"}</Badge>
            </div>
            <div className="mt-4">
              {isActive ? (
                <Button
                  variant="destructive"
                  className="w-full"
                  disabled={isSelf || activeSaving}
                  onClick={() => setPendingActive(false)}
                  title={isSelf ? "You cannot deactivate your own account." : undefined}
                >
                  <UserX className="h-4 w-4" />
                  Deactivate account
                </Button>
              ) : (
                <Button
                  variant="success"
                  className="w-full"
                  disabled={activeSaving}
                  onClick={() => setPendingActive(true)}
                >
                  <UserCheck className="h-4 w-4" />
                  Activate account
                </Button>
              )}
              {isSelf ? (
                <p className="mt-2 text-center text-[11px] text-muted-foreground">
                  You cannot deactivate your own account.
                </p>
              ) : (
                <p className="mt-2 text-[11px] leading-4 text-muted-foreground">
                  Deactivated users are signed out and blocked from signing in. At least one active Super
                  Admin must always remain.
                </p>
              )}
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-foreground">Role &amp; permissions</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">Determines access to the admin panel.</p>
              </div>
              <RoleBadge role={roleValue} />
            </div>
            <div className="mt-4">
              <Label htmlFor="user-role" className="mb-1.5 inline-block">
                Role
              </Label>
              {isSuperAdmin ? (
                <Select
                  id="user-role"
                  value={roleValue}
                  onChange={(event) => {
                    const next = event.target.value as Role;
                    if (next !== roleValue) setPendingRole(next);
                  }}
                  disabled={roleSaving}
                >
                  {ROLES.map((role) => (
                    <option key={role} value={role}>
                      {ROLE_LABELS[role]}
                    </option>
                  ))}
                </Select>
              ) : (
                <div className="flex h-10 items-center rounded-lg border border-input bg-muted/40 px-3 text-sm text-muted-foreground">
                  {ROLE_LABELS[roleValue]}
                </div>
              )}
              <p className="mt-2 text-[11px] leading-4 text-muted-foreground">
                {ROLE_DESCRIPTIONS[roleValue]}
              </p>
              {!isSuperAdmin ? (
                <p className="mt-2 inline-flex items-start gap-1.5 rounded-lg bg-muted/60 px-2.5 py-2 text-[11px] leading-4 text-muted-foreground">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  Only a Super Admin can change user roles.
                </p>
              ) : null}
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
              <KeyRound className="h-4 w-4 text-muted-foreground" />
              Password
            </h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Reset the password on behalf of this user. Share the new password through a secure channel.
            </p>
            <Button variant="outline" className="mt-4 w-full" onClick={() => setResetOpen(true)}>
              <KeyRound className="h-4 w-4" />
              Reset password
            </Button>
          </section>

          <section className="rounded-2xl border border-border bg-card p-5 text-xs shadow-sm">
            <h2 className="text-sm font-semibold text-foreground">Account metadata</h2>
            <dl className="mt-3 space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">User ID</dt>
                <dd className="max-w-[190px] truncate font-mono text-[11px] text-foreground" title={account.id}>
                  {account.id}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-1.5 text-muted-foreground">
                  <CalendarDays className="h-3.5 w-3.5" />
                  Joined
                </dt>
                <dd className="text-foreground">{account.createdAt ? formatDateTime(account.createdAt) : "—"}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Last login</dt>
                <dd className="text-foreground">
                  {account.lastLoginAt ? formatDateTime(account.lastLoginAt) : "Never"}
                </dd>
              </div>
            </dl>
          </section>
        </aside>
      </div>

      <ConfirmDialog
        open={pendingRole !== null}
        onOpenChange={(open) => {
          if (!open && !roleSaving) setPendingRole(null);
        }}
        title={
          pendingRole && account
            ? `Change role to ${ROLE_LABELS[pendingRole]}?`
            : "Change user role?"
        }
        description={
          pendingRole
            ? `${account?.name ?? "This user"} will immediately receive the permissions for the ${ROLE_LABELS[pendingRole]} role. ${ROLE_DESCRIPTIONS[pendingRole]}`
            : ""
        }
        confirmLabel={roleSaving ? "Updating…" : "Change role"}
        variant="default"
        onConfirm={handleRoleChange}
      />

      <ConfirmDialog
        open={pendingActive !== null}
        onOpenChange={(open) => {
          if (!open && !activeSaving) setPendingActive(null);
        }}
        title={pendingActive ? `Activate ${account.name}?` : `Deactivate ${account.name}?`}
        description={
          pendingActive
            ? "The user will be able to sign in and use the site again."
            : "The user will be signed out and blocked from signing in until reactivated."
        }
        confirmLabel={pendingActive ? "Activate user" : "Deactivate user"}
        variant={pendingActive ? "default" : "destructive"}
        onConfirm={handleActiveToggle}
      />

      <Dialog open={resetOpen} onOpenChange={closeResetDialog}>
        <DialogContent className="max-w-md">
          <form onSubmit={handleResetPassword} noValidate>
            <DialogHeader>
              <DialogTitle>Reset password</DialogTitle>
              <DialogDescription>
                Set a new password for {account.name} (@{account.username}). They will be able to sign in
                with it immediately.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 p-5 sm:p-6">
              {resetError ? (
                <div
                  className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-xs font-medium text-destructive"
                  role="alert"
                >
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{resetError}</span>
                </div>
              ) : null}

              <div>
                <Label htmlFor="reset-new-password" className="mb-1.5 inline-block">
                  New password
                </Label>
                <div className="relative">
                  <Input
                    id="reset-new-password"
                    type={showPassword ? "text" : "password"}
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                    autoComplete="new-password"
                    placeholder="Enter a strong password"
                    className="pr-10"
                    disabled={resetting}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <Label htmlFor="reset-confirm-password" className="mb-1.5 inline-block">
                  Confirm new password
                </Label>
                <Input
                  id="reset-confirm-password"
                  type={showPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  autoComplete="new-password"
                  placeholder="Re-enter the new password"
                  disabled={resetting}
                />
              </div>

              <ul className="grid grid-cols-2 gap-1.5 rounded-xl border border-border bg-muted/30 p-3">
                {checks.map((check) => (
                  <li
                    key={check.label}
                    className={cn(
                      "flex items-center gap-1.5 text-[11px] font-medium",
                      check.ok ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground"
                    )}
                  >
                    <Check className={cn("h-3.5 w-3.5 shrink-0", !check.ok && "opacity-35")} />
                    {check.label}
                  </li>
                ))}
              </ul>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => closeResetDialog(false)} disabled={resetting}>
                Cancel
              </Button>
              <Button type="submit" disabled={resetting}>
                {resetting ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
                {resetting ? "Resetting…" : "Reset password"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
