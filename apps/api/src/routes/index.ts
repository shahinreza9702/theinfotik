import { Router } from "express";
import authRoutes from "../modules/auth/auth.routes";
import userRoutes from "../modules/users/user.routes";
import authorRoutes from "../modules/users/author.routes";
import articleRoutes from "../modules/articles/article.routes";
import categoryRoutes from "../modules/categories/category.routes";
import homepageSectionRoutes from "../modules/homepage-sections/homepage-section.routes";
import advertisementRoutes from "../modules/advertisements/advertisement.routes";
import tagRoutes from "../modules/tags/tag.routes";
import mediaRoutes from "../modules/media/media.routes";
import commentRoutes from "../modules/comments/comment.routes";
import auditLogRoutes from "../modules/audit-logs/audit-log.routes";
import analyticsRoutes from "../modules/analytics/analytics.routes";
import settingRoutes from "../modules/settings/setting.routes";
import newsletterRoutes from "../modules/newsletter/newsletter.routes";
import notificationRoutes from "../modules/notifications/notification.routes";
import bookmarkRoutes from "../modules/bookmarks/bookmark.routes";

const router = Router();

router.use("/auth", authRoutes);
router.use("/users", userRoutes);
router.use("/authors", authorRoutes);
router.use("/articles", articleRoutes);
router.use("/categories", categoryRoutes);
router.use("/homepage-sections", homepageSectionRoutes);
router.use("/advertisements", advertisementRoutes);
router.use("/tags", tagRoutes);
router.use("/media", mediaRoutes);
router.use("/comments", commentRoutes);
router.use("/audit-logs", auditLogRoutes);
router.use("/analytics", analyticsRoutes);
router.use("/settings", settingRoutes);
router.use("/newsletter", newsletterRoutes);
router.use("/notifications", notificationRoutes);
router.use("/bookmarks", bookmarkRoutes);

export default router;
