import { defineConfig } from "@ohrapif/framework/config";

export const appConfig = defineConfig({
  server: { host: process.env.HOST ?? "0.0.0.0", port: Number(process.env.PORT ?? 8000) },
  auth: {
    jwt: {
      secret: process.env.JWTSECRET,
      tokenLifetime: 3600,
    },
    password: { costFactor: 10 },
  },
  uploads: { maxFileSize: 10 * 1024 * 1024 },
  database: {
    database: process.env.PGDATABASE,
    password: process.env.PGPASSWORD,
    host: process.env.PGHOST,
    user: process.env.PGUSER,
    port: Number(process.env.PGPORT),
  },
  rateLimit: { enabled: true, maxRequests: 100, windowSeconds: 60 },
  api: { version: "v1" },
  controllers: [
    { name: "UserController", load: () => import("./Controllers/UserController.ts") },
    { name: "JourneyControllerV1", load: () => import("./Controllers/JourneyControllerV1.ts") },
    { name: "JourneyControllerV2", load: () => import("./Controllers/JourneyControllerV2.ts") },
    { name: "StepController", load: () => import("./Controllers/StepController.ts") },
    { name: "CommentController", load: () => import("./Controllers/CommentController.ts") },
  ],
});
