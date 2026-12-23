"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const app_1 = require("./app");
const env_1 = require("./config/env");
const prisma_1 = require("./database/prisma");
async function main() {
    await prisma_1.prisma.$connect();
    const app = (0, app_1.createApp)();
    const server = app.listen(env_1.env.PORT, () => {
        console.log(`TheInfoTik API listening on http://localhost:${env_1.env.PORT} (${env_1.env.NODE_ENV})`);
    });
    const shutdown = async (signal) => {
        console.log(`\n${signal} received. Shutting down...`);
        server.close(async () => {
            await prisma_1.prisma.$disconnect();
            process.exit(0);
        });
        setTimeout(() => process.exit(1), 10_000).unref();
    };
    process.on("SIGINT", () => void shutdown("SIGINT"));
    process.on("SIGTERM", () => void shutdown("SIGTERM"));
}
main().catch(async (error) => {
    console.error("Failed to start server:", error);
    await prisma_1.prisma.$disconnect().catch(() => undefined);
    process.exit(1);
});
//# sourceMappingURL=server.js.map