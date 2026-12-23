import { Prisma, PrismaClient } from "@prisma/client";
import { Request } from "express";
import { prisma } from "../database/prisma";

type AuditInput = {
  req?: Request;
  userId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  oldData?: unknown;
  newData?: unknown;
};

function toJson(value: unknown): Prisma.InputJsonValue | undefined {
  if (value === undefined || value === null) return undefined;
  // Strip sensitive fields & ensure plain JSON
  const json = JSON.parse(JSON.stringify(value));
  if (json && typeof json === "object") {
    for (const key of Object.keys(json)) {
      if (/password|token|secret/i.test(key)) delete json[key];
    }
  }
  return json as Prisma.InputJsonValue;
}

export async function writeAudit(input: AuditInput): Promise<void> {
  try {
    await prisma.auditLog.create({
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
  } catch (error) {
    console.error("[audit] failed to write audit log", error);
  }
}

export async function createNotification(
  db: PrismaClient | Prisma.TransactionClient,
  input: {
    userId: string;
    type: Prisma.NotificationCreateInput["type"];
    title: string;
    message: string;
  }
) {
  return db.notification.create({
    data: {
      userId: input.userId,
      type: input.type,
      title: input.title,
      message: input.message,
    },
  });
}
