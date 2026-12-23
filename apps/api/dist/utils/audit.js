"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.writeAudit = writeAudit;
exports.createNotification = createNotification;
const prisma_1 = require("../database/prisma");
function toJson(value) {
    if (value === undefined || value === null)
        return undefined;
    // Strip sensitive fields & ensure plain JSON
    const json = JSON.parse(JSON.stringify(value));
    if (json && typeof json === "object") {
        for (const key of Object.keys(json)) {
            if (/password|token|secret/i.test(key))
                delete json[key];
        }
    }
    return json;
}
async function writeAudit(input) {
    try {
        await prisma_1.prisma.auditLog.create({
            data: {
                userId: input.userId ?? input.req?.user?.id ?? null,
                action: input.action,
                entityType: input.entityType,
                entityId: input.entityId ?? null,
                oldData: toJson(input.oldData),
                newData: toJson(input.newData),
                ipAddress: input.req?.ip ?? null,
                userAgent: input.req?.get("user-agent") ?? null,
            },
        });
    }
    catch (error) {
        console.error("[audit] failed to write audit log", error);
    }
}
async function createNotification(db, input) {
    return db.notification.create({
        data: {
            userId: input.userId,
            type: input.type,
            title: input.title,
            message: input.message,
        },
    });
}
//# sourceMappingURL=audit.js.map