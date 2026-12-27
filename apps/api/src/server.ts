import { createApp } from "./app";
import { env } from "./config/env";
import { prisma } from "./database/prisma";

// Vercel's Express runtime consumes the exported handler. The local listener
// below is only started outside Vercel, so the same entry point works locally
// and in production.
export const app = createApp();
export default app;

async function main() {
  await prisma.$connect();
  const server = app.listen(env.PORT, () => {
    console.log(`TheInfoTik API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  });

  const shutdown = async (signal: string) => {
    console.log(`\n${signal} received. Shutting down...`);
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

if (process.env.VERCEL !== "1") {
  main().catch(async (error) => {
    console.error("Failed to start server:", error);
    await prisma.$disconnect().catch(() => undefined);
    process.exit(1);
  });
}
