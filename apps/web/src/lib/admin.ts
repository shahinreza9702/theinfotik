import type { ArticleStatus, Role } from "@/lib/api";
import type { BadgeProps } from "@/components/ui/badge";

export const STAFF_ROLES: Role[] = ["EDITOR", "ADMIN", "SUPER_ADMIN"];
export const ADMIN_ROLES: Role[] = ["ADMIN", "SUPER_ADMIN"];
export const WRITER_ROLES: Role[] = ["AUTHOR", "EDITOR", "ADMIN", "SUPER_ADMIN"];
export const MODERATION_ROLES: Role[] = ["MODERATOR", "ADMIN", "SUPER_ADMIN"];

export const ARTICLE_STATUS_ORDER: ArticleStatus[] = [
  "DRAFT",
  "PENDING_REVIEW",
  "APPROVED",
  "REJECTED",
  "PUBLISHED",
  "ARCHIVED",
];

export const ARTICLE_STATUS_LABELS: Record<ArticleStatus, string> = {
  DRAFT: "Draft",
  PENDING_REVIEW: "Pending review",
  APPROVED: "Approved",
  REJECTED: "Needs revision",
  PUBLISHED: "Published",
  ARCHIVED: "Archived",
};

export const COMMENT_STATUS_LABELS: Record<"PENDING" | "APPROVED" | "REJECTED", string> = {
  PENDING: "Pending",
  APPROVED: "Approved",
  REJECTED: "Rejected",
};

export const ROLE_LABELS: Record<Role, string> = {
  SUPER_ADMIN: "Super Admin",
  ADMIN: "Admin",
  EDITOR: "Editor",
  AUTHOR: "Author",
  MODERATOR: "Moderator",
  READER: "Reader",
};

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  SUPER_ADMIN: "Full access, including roles and password resets for other super admins.",
  ADMIN: "Manages content, users, settings, comments and audit logs.",
  EDITOR: "Reviews, approves and publishes articles; manages tags and media.",
  AUTHOR: "Writes articles and submits them for editorial review.",
  MODERATOR: "Reviews and moderates reader comments.",
  READER: "Public site member without admin access.",
};

export function articleStatusVariant(status: ArticleStatus): NonNullable<BadgeProps["variant"]> {
  switch (status) {
    case "PUBLISHED":
      return "success";
    case "APPROVED":
      return "default";
    case "PENDING_REVIEW":
      return "warning";
    case "REJECTED":
      return "destructive";
    case "ARCHIVED":
      return "secondary";
    case "DRAFT":
    default:
      return "outline";
  }
}

export function commentStatusVariant(status: "PENDING" | "APPROVED" | "REJECTED"): NonNullable<BadgeProps["variant"]> {
  if (status === "APPROVED") return "success";
  if (status === "REJECTED") return "destructive";
  return "warning";
}

export function roleVariant(role: Role): NonNullable<BadgeProps["variant"]> {
  switch (role) {
    case "SUPER_ADMIN":
      return "destructive";
    case "ADMIN":
      return "default";
    case "EDITOR":
      return "success";
    case "AUTHOR":
      return "warning";
    case "MODERATOR":
      return "secondary";
    case "READER":
    default:
      return "outline";
  }
}

export function humanizeAction(action: string): string {
  return action
    .toLowerCase()
    .split("_")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export const ALLOWED_ARTICLE_TRANSITIONS: Record<ArticleStatus, ArticleStatus[]> = {
  DRAFT: ["PENDING_REVIEW"],
  PENDING_REVIEW: ["APPROVED", "REJECTED", "DRAFT"],
  APPROVED: ["PUBLISHED", "REJECTED"],
  REJECTED: ["DRAFT", "PENDING_REVIEW"],
  PUBLISHED: ["ARCHIVED"],
  ARCHIVED: ["PUBLISHED"],
};

export function isStaffRole(role: Role): boolean {
  return STAFF_ROLES.includes(role);
}

export function isWriterRole(role: Role): boolean {
  return WRITER_ROLES.includes(role);
}

export function canModerateComments(role: Role): boolean {
  return MODERATION_ROLES.includes(role);
}

export function canManageArticle(
  role: Role,
  userId: string,
  article: { authorId: string; status: ArticleStatus }
): boolean {
  if (isStaffRole(role)) return true;
  return article.authorId === userId && (article.status === "DRAFT" || article.status === "REJECTED");
}

/** Mirrors the backend's transition rules so only valid actions are shown. */
export function availableArticleTransitions(
  role: Role,
  status: ArticleStatus,
  isOwner: boolean
): ArticleStatus[] {
  const staff = isStaffRole(role);
  return ALLOWED_ARTICLE_TRANSITIONS[status].filter((next) => {
    switch (next) {
      case "PENDING_REVIEW":
        return staff || isOwner;
      case "DRAFT":
        return staff || isOwner;
      case "APPROVED":
      case "REJECTED":
      case "PUBLISHED":
      case "ARCHIVED":
        return staff;
      default:
        return false;
    }
  });
}

export function transitionActionLabel(current: ArticleStatus, next: ArticleStatus): string {
  if (next === "PENDING_REVIEW") return current === "DRAFT" ? "Submit for review" : "Resubmit for review";
  if (next === "APPROVED") return "Approve";
  if (next === "REJECTED") return "Request revision";
  if (next === "DRAFT") return current === "REJECTED" ? "Return to draft" : "Move to draft";
  if (next === "PUBLISHED") return current === "ARCHIVED" ? "Republish" : "Publish now";
  if (next === "ARCHIVED") return "Archive";
  return next;
}

export function homeForRole(role: Role): string {
  if (role === "AUTHOR") return "/admin/articles";
  if (role === "MODERATOR") return "/admin/dashboard";
  if (STAFF_ROLES.includes(role)) return "/admin/dashboard";
  return "/account";
}
