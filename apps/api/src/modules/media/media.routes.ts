import { Router } from "express";
import { Prisma } from "@prisma/client";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import multer from "multer";
import { z } from "zod";
import { env } from "../../config/env";
import { prisma } from "../../database/prisma";
import { ADMIN_ROLES, AUTHOR_ROLES, authenticate, requireRole, STAFF_ROLES } from "../../middlewares/auth";
import { Role } from "@prisma/client";
import { validateQuery } from "../../middlewares/validate";
import { writeAudit } from "../../utils/audit";
import { AppError, notFound } from "../../utils/errors";
import { getPagination, paginationMeta, sendSuccess } from "../../utils/http";
import { plainText } from "../../utils/sanitize";

const router = Router();

export const uploadDir = path.isAbsolute(env.UPLOAD_DIR)
  ? env.UPLOAD_DIR
  : path.resolve(process.cwd(), env.UPLOAD_DIR);

fs.mkdirSync(uploadDir, { recursive: true });

const MIME_EXTENSIONS: Record<string, string[]> = {
  "image/jpeg": ["jpg", "jpeg"],
  "image/png": ["png"],
  "image/webp": ["webp"],
  "image/gif": ["gif"],
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.MAX_UPLOAD_BYTES, files: 1, fields: 5 },
  fileFilter: (_req, file, callback) => {
    if (!MIME_EXTENSIONS[file.mimetype]) {
      callback(new AppError(400, "Only JPEG, PNG, WebP and GIF images are allowed", "INVALID_FILE_TYPE"));
      return;
    }
    callback(null, true);
  },
});

function matchesMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 12) return false;
  if (mimeType === "image/jpeg") return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (mimeType === "image/png") {
    return buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  }
  if (mimeType === "image/gif") {
    const signature = buffer.subarray(0, 6).toString("ascii");
    return signature === "GIF87a" || signature === "GIF89a";
  }
  if (mimeType === "image/webp") {
    return buffer.subarray(0, 4).toString("ascii") === "RIFF" && buffer.subarray(8, 12).toString("ascii") === "WEBP";
  }
  return false;
}

function readDimensions(buffer: Buffer, mimeType: string): { width: number | null; height: number | null } {
  try {
    if (mimeType === "image/png" && buffer.length >= 24) {
      return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
    }
    if (mimeType === "image/gif" && buffer.length >= 10) {
      return { width: buffer.readUInt16LE(6), height: buffer.readUInt16LE(8) };
    }
    if (mimeType === "image/webp") {
      const chunk = buffer.subarray(12, 16).toString("ascii");
      if (chunk === "VP8X" && buffer.length >= 30) {
        const w = 1 + (buffer[24] | (buffer[25] << 8) | (buffer[26] << 16));
        const h = 1 + (buffer[27] | (buffer[28] << 8) | (buffer[29] << 16));
        return { width: w, height: h };
      }
      if (chunk === "VP8 " && buffer.length >= 30) {
        return { width: buffer.readUInt16LE(26) & 0x3fff, height: buffer.readUInt16LE(28) & 0x3fff };
      }
      if (chunk === "VP8L" && buffer.length >= 25) {
        const bits = buffer.readUInt32LE(21);
        return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
      }
    }
  } catch {
    // Ignore malformed dimension headers; the binary signature was already verified.
  }
  return { width: null, height: null };
}

const mediaSelect = {
  id: true,
  url: true,
  publicId: true,
  fileName: true,
  mimeType: true,
  size: true,
  width: true,
  height: true,
  altText: true,
  createdAt: true,
  uploader: { select: { id: true, name: true, username: true } },
} as const;

// POST /api/media/upload
router.post(
  "/upload",
  authenticate,
  requireRole(...AUTHOR_ROLES),
  upload.single("file"),
  async (req, res) => {
    const file = req.file;
    if (!file) throw new AppError(400, "No image file provided (field name must be \"file\")", "NO_FILE");

    const allowedExtensions = MIME_EXTENSIONS[file.mimetype];
    const originalExt = path.extname(file.originalname || "").replace(".", "").toLowerCase();
    if (!allowedExtensions || !allowedExtensions.includes(originalExt)) {
      throw new AppError(
        400,
        "File extension does not match the declared image type",
        "INVALID_FILE_EXTENSION"
      );
    }
    if (!matchesMagicBytes(file.buffer, file.mimetype)) {
      throw new AppError(400, "File content does not match its image type", "INVALID_FILE_CONTENT");
    }

    const storedName = `${crypto.randomUUID()}.${originalExt === "jpeg" ? "jpg" : originalExt}`;
    const filePath = path.join(uploadDir, storedName);
    await fs.promises.writeFile(filePath, file.buffer, { flag: "wx" });

    const { width, height } = readDimensions(file.buffer, file.mimetype);
    const fileName = plainText(file.originalname || storedName).slice(0, 200);
    const altText = typeof req.body?.altText === "string" ? plainText(req.body.altText).slice(0, 250) : null;
    const url = `${env.API_PUBLIC_URL.replace(/\/$/, "")}/uploads/${storedName}`;

    try {
      const media = await prisma.media.create({
        data: {
          uploadedBy: req.user!.id,
          url,
          publicId: storedName,
          fileName,
          mimeType: file.mimetype,
          size: file.size,
          width,
          height,
          altText: altText || null,
        },
        select: mediaSelect,
      });
      await writeAudit({
        req,
        action: "MEDIA_UPLOAD",
        entityType: "Media",
        entityId: media.id,
        newData: { url: media.url, fileName: media.fileName, size: media.size },
      });
      sendSuccess(res, media, undefined, 201);
    } catch (error) {
      await fs.promises.unlink(filePath).catch(() => undefined);
      throw error;
    }
  }
);

// GET /api/media
router.get("/", authenticate, requireRole(...AUTHOR_ROLES), validateQuery(
  z.object({
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(50).optional(),
    q: z.string().trim().max(120).optional(),
  })
), async (req, res) => {
  const { page, limit, skip, take } = getPagination(res.locals.query as Record<string, unknown>, {
    page: 1,
    limit: 24,
  });
  const q = (res.locals.query as { q?: string }).q;
  const where: Prisma.MediaWhereInput = q
    ? {
        OR: [
          { fileName: { contains: q, mode: "insensitive" } },
          { altText: { contains: q, mode: "insensitive" } },
        ],
      }
    : {};
  const [total, media] = await Promise.all([
    prisma.media.count({ where }),
    prisma.media.findMany({ where, orderBy: { createdAt: "desc" }, skip, take, select: mediaSelect }),
  ]);
  sendSuccess(res, media, paginationMeta(total, page, limit));
});

// GET /api/media/:id
router.get("/:id", authenticate, requireRole(...STAFF_ROLES), async (req, res) => {
  const media = await prisma.media.findUnique({ where: { id: String(req.params.id) }, select: mediaSelect });
  if (!media) throw notFound("Media");
  sendSuccess(res, media);
});

// DELETE /api/media/:id
router.delete("/:id", authenticate, requireRole(...ADMIN_ROLES, Role.EDITOR), async (req, res) => {
  const existing = await prisma.media.findUnique({ where: { id: String(req.params.id) } });
  if (!existing) throw notFound("Media");
  await prisma.media.delete({ where: { id: existing.id } });
  // Only local files in the uploads directory are removed (basename guard blocks traversal)
  if (existing.url.includes("/uploads/") && path.basename(existing.publicId) === existing.publicId) {
    await fs.promises.unlink(path.join(uploadDir, existing.publicId)).catch(() => undefined);
  }
  await writeAudit({
    req,
    action: "MEDIA_DELETE",
    entityType: "Media",
    entityId: existing.id,
    oldData: { url: existing.url, fileName: existing.fileName },
  });
  sendSuccess(res, { message: "Media deleted", id: existing.id });
});

export default router;
