import { defineConfig } from "@ohrapif/framework/config";
import { loadEnvFile } from 'node:process';
loadEnvFile('./.env');

export const appConfig = defineConfig({
  server: { host: "127.0.0.1", port: 8000 },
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
});
