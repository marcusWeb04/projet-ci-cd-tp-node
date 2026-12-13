import { describe, expect, it } from "vitest";
import { DEFAULT_CONFIG } from "../../packages/framework/src/config/default.ts";

describe("DEFAULT_CONFIG", () => {
  it("exposes the documented default values", () => {
    expect(DEFAULT_CONFIG).toStrictEqual({
      server: { host: "0.0.0.0", port: 8000 },
      database: { user: "postgres", password: "98765432", host: "0.0.0.0", port: 5432, database: "app" },
      auth: {
        jwt: { secret: null, tokenLifetime: 900 },
        password: { costFactor: 12 },
      },
      cors: {
        enabled: true,
        allowedOrigins: ["http://localhost:5173"],
        allowedMethods: ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization", "Accept"],
        allowCredentials: false,
      },
      uploads: {
        directory: "./uploads",
        maxFileSize: 5 * 1024 * 1024,
        allowedMimeTypes: ["image/png", "image/jpeg", "image/webp", "application/pdf"],
      },
      securityHeaders: {
        enabled: true,
        headers: {
          "X-Content-Type-Options": "nosniff",
          "X-Frame-Options": "DENY",
          "Referrer-Policy": "no-referrer",
          "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
          "Cross-Origin-Opener-Policy": "same-origin",
          "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
        },
      },
      rateLimit: { enabled: true, maxRequests: 100, windowSeconds: 60 },
      api: { version: "v1", basePath: "/api" },
      controllers: [],
    });
  });

  it("is frozen at the top level", () => {
    expect(Object.isFrozen(DEFAULT_CONFIG)).toBe(true);
  });
});
