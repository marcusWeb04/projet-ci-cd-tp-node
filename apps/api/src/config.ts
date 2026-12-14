import { defineConfig } from "@ohrapif/framework/config";

export const appConfig = defineConfig({
  server: { host: process.env.HOST ?? "0.0.0.0", port: Number(process.env.PORT ?? 8000) },
  auth: { jwt: { secret: process.env.JWTSECRET } },
  uploads: { maxFileSize: 10 * 1024 * 1024 },
  database: {
    database: process.env.PGDATABASE,
    password: process.env.PGPASSWORD,
    host: process.env.PGHOST,
    user: process.env.PGUSER,
    port: Number(process.env.PGPORT),
  },
  rateLimit: { maxRequests: 200, windowSeconds: 60 },
  api: { version: "v1" },
    controllers: [
    { name: "ArticleController", load: () => import("./Controllers/ArticleController.ts") },
    { name: "AuthorController",  load: () => import("./Controllers/AuthorController.ts") },
    { name: "BookController",    load: () => import("./Controllers/BookController.ts") },
    { name: "ReviewController",  load: () => import("./Controllers/ReviewController.ts") },
    { name: "WebsiteController", load: () => import("./Controllers/WebsiteController.ts") },
  ],
});
