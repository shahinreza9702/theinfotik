"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.uploadDir = void 0;
const express_1 = require("express");
const node_crypto_1 = __importDefault(require("node:crypto"));
const node_fs_1 = __importDefault(require("node:fs"));
const node_path_1 = __importDefault(require("node:path"));
const multer_1 = __importDefault(require("multer"));
const zod_1 = require("zod");
const env_1 = require("../../config/env");
const prisma_1 = require("../../database/prisma");
const auth_1 = require("../../middlewares/auth");
const client_1 = require("@prisma/client");
const validate_1 = require("../../middlewares/validate");
const audit_1 = require("../../utils/audit");
const errors_1 = require("../../utils/errors");
const http_1 = require("../../utils/http");
const sanitize_1 = require("../../utils/sanitize");
const router = (0, express_1.Router)();
exports.uploadDir = node_path_1.default.isAbsolute(env_1.env.UPLOAD_DIR)
    ? env_1.env.UPLOAD_DIR
    : node_path_1.default.resolve(process.cwd(), env_1.env.UPLOAD_DIR);
node_fs_1.default.mkdirSync(exports.uploadDir, { recursive: true });
const MIME_EXTENSIONS = {
    "image/jpeg": ["jpg", "jpeg"],
    "image/png": ["png"],
    "image/webp": ["webp"],
    "image/gif": ["gif"],
};
const upload = (0, multer_1.default)({
    storage: multer_1.default.memoryStorage(),
    limits: { fileSize: env_1.env.MAX_UPLOAD_BYTES, files: 1, fields: 5 },
    fileFilter: (_req, file, callback) => {
        if (!MIME_EXTENSIONS[file.mimetype]) {
            callback(new errors_1.AppError(400, "Only JPEG, PNG, WebP and GIF images are allowed", "INVALID_FILE_TYPE"));
            return;
        }
        callback(null, true);
    },
});
function matchesMagicBytes(buffer, mimeType) {
    if (buffer.length < 12)
        return false;
    if (mimeType === "image/jpeg")
        return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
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
function readDimensions(buffer, mimeType) {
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
    }
    catch {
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
};
// POST /api/media/upload
router.post("/upload", auth_1.authenticate, (0, auth_1.requireRole)(...auth_1.AUTHOR_ROLES), upload.single("file"), async (req, res) => {
    const file = req.file;
    if (!file)
        throw new errors_1.AppError(400, "No image file provided (field name must be \"file\")", "NO_FILE");
    const allowedExtensions = MIME_EXTENSIONS[file.mimetype];
    const originalExt = node_path_1.default.extname(file.originalname || "").replace(".", "").toLowerCase();
    if (!allowedExtensions || !allowedExtensions.includes(originalExt)) {
        throw new errors_1.AppError(400, "File extension does not match the declared image type", "INVALID_FILE_EXTENSION");
    }
    if (!matchesMagicBytes(file.buffer, file.mimetype)) {
        throw new errors_1.AppError(400, "File content does not match its image type", "INVALID_FILE_CONTENT");
    }
    const storedName = `${node_crypto_1.default.randomUUID()}.${originalExt === "jpeg" ? "jpg" : originalExt}`;
    const filePath = node_path_1.default.join(exports.uploadDir, storedName);
    await node_fs_1.default.promises.writeFile(filePath, file.buffer, { flag: "wx" });
    const { width, height } = readDimensions(file.buffer, file.mimetype);
    const fileName = (0, sanitize_1.plainText)(file.originalname || storedName).slice(0, 200);
    const altText = typeof req.body?.altText === "string" ? (0, sanitize_1.plainText)(req.body.altText).slice(0, 250) : null;
    const url = `${env_1.env.API_PUBLIC_URL.replace(/\/$/, "")}/uploads/${storedName}`;
    try {
        const media = await prisma_1.prisma.media.create({
            data: {
                uploadedBy: req.user.id,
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
        await (0, audit_1.writeAudit)({
            req,
            action: "MEDIA_UPLOAD",
            entityType: "Media",
            entityId: media.id,
            newData: { url: media.url, fileName: media.fileName, size: media.size },
        });
        (0, http_1.sendSuccess)(res, media, undefined, 201);
    }
    catch (error) {
        await node_fs_1.default.promises.unlink(filePath).catch(() => undefined);
        throw error;
    }
});
// GET /api/media
router.get("/", auth_1.authenticate, (0, auth_1.requireRole)(...auth_1.AUTHOR_ROLES), (0, validate_1.validateQuery)(zod_1.z.object({
    page: zod_1.z.coerce.number().int().min(1).optional(),
    limit: zod_1.z.coerce.number().int().min(1).max(50).optional(),
    q: zod_1.z.string().trim().max(120).optional(),
})), async (req, res) => {
    const { page, limit, skip, take } = (0, http_1.getPagination)(res.locals.query, {
        page: 1,
        limit: 24,
    });
    const q = res.locals.query.q;
    const where = q
        ? {
            OR: [
                { fileName: { contains: q, mode: "insensitive" } },
                { altText: { contains: q, mode: "insensitive" } },
            ],
        }
        : {};
    const [total, media] = await Promise.all([
        prisma_1.prisma.media.count({ where }),
        prisma_1.prisma.media.findMany({ where, orderBy: { createdAt: "desc" }, skip, take, select: mediaSelect }),
    ]);
    (0, http_1.sendSuccess)(res, media, (0, http_1.paginationMeta)(total, page, limit));
});
// GET /api/media/:id
router.get("/:id", auth_1.authenticate, (0, auth_1.requireRole)(...auth_1.STAFF_ROLES), async (req, res) => {
    const media = await prisma_1.prisma.media.findUnique({ where: { id: String(req.params.id) }, select: mediaSelect });
    if (!media)
        throw (0, errors_1.notFound)("Media");
    (0, http_1.sendSuccess)(res, media);
});
// DELETE /api/media/:id
router.delete("/:id", auth_1.authenticate, (0, auth_1.requireRole)(...auth_1.ADMIN_ROLES, client_1.Role.EDITOR), async (req, res) => {
    const existing = await prisma_1.prisma.media.findUnique({ where: { id: String(req.params.id) } });
    if (!existing)
        throw (0, errors_1.notFound)("Media");
    await prisma_1.prisma.media.delete({ where: { id: existing.id } });
    // Only local files in the uploads directory are removed (basename guard blocks traversal)
    if (existing.url.includes("/uploads/") && node_path_1.default.basename(existing.publicId) === existing.publicId) {
        await node_fs_1.default.promises.unlink(node_path_1.default.join(exports.uploadDir, existing.publicId)).catch(() => undefined);
    }
    await (0, audit_1.writeAudit)({
        req,
        action: "MEDIA_DELETE",
        entityType: "Media",
        entityId: existing.id,
        oldData: { url: existing.url, fileName: existing.fileName },
    });
    (0, http_1.sendSuccess)(res, { message: "Media deleted", id: existing.id });
});
exports.default = router;
//# sourceMappingURL=media.routes.js.map