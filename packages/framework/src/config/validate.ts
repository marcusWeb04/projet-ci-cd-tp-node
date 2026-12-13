import { ConfigError } from "./errors.ts";
import type { FrameworkConfig } from "./types.ts";

const HTTP_METHODS = new Set(["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]);

// definition des parternes a suivre pour une pre-validation
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const HEADER_VALUE = /^[\t\x20-\x7E\u00A0-\uFFFF]*$/;
const MIME_TYPE = /^[\w!#$%&^.+`|~-]+\/(\*|[\w!#$%&^.+`|~-]+)$/;
const ORIGIN = /^https?:\/\/[a-zA-Z0-9._~-]+(:\d{1,5})?$/;
const VERSION = /^v[1-9]\d*$/;
const URL_PATH = /^\/(\S+)?$/;

function fail(path: string, message: string): never {
  throw new ConfigError(path, message);
}

function warn(path: string, message: string): void {
  console.warn(`[config:warning] ${path}: ${message}`);
}

// verifie que la valeur est une chaine non vide
function requireNonEmptyString(path: string, value: unknown): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    fail(path, "expected a non-empty string");
  }
  return value;
}

// verifie que la valeur est un nombre entre deux bornes
function requireIntInRange(path: string, value: unknown, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isInteger(value)) {
    fail(path, `expected an integer, got ${JSON.stringify(value)}`);
  }
  if (value < min || value > max) {
    fail(path, `expected an integer between ${min} and ${max}, got ${value}`);
  }
  return value;
}

// appelle les fonctions de validation, leve une erreur dès que possible
export function validateConfig(config: FrameworkConfig): void {
  validateServer(config);
  validateDatabase(config);
  validateAuth(config);
  validateCors(config);
  validateUploads(config);
  validateSecurityHeaders(config);
  validateRateLimit(config);
  validateApi(config);
  validateControllers(config);
  warnAboutRiskySettings(config);
}

function validateServer(config: FrameworkConfig): void {
  requireNonEmptyString("server.host", config.server.host);
  requireIntInRange("server.port", config.server.port, 1, 65535);
}

function validateDatabase(config: FrameworkConfig): void {
  const { user, password, host, port, database } = config.database;
  requireNonEmptyString("database.user", user);
  requireNonEmptyString("database.host", host);
  requireNonEmptyString("database.database", database);
  if (typeof password !== "string") fail("database.password", "expected a string");
  if (password.length === 0) warn("database.password", "empty database password");
  requireIntInRange("database.port", port, 1, 65535);
}

function validateAuth(config: FrameworkConfig): void {
  const secret = requireNonEmptyString("auth.jwt.secret", config.auth.jwt.secret);
  if (/\s/.test(secret)) fail("auth.jwt.secret", "must not contain whitespace or control characters");
  if (secret.length < 32) warn("auth.jwt.secret", `secret is short (${secret.length} characters); 32+ recommended`);
  requireIntInRange("auth.jwt.tokenLifetime", config.auth.jwt.tokenLifetime, 1, 7 * 24 * 3600);
  requireIntInRange("auth.password.costFactor", config.auth.password.costFactor, 4, 15);
}

function validateCors(config: FrameworkConfig): void {
  const { enabled, allowedOrigins, allowedMethods, allowedHeaders, allowCredentials } = config.cors;
  if (typeof enabled !== "boolean") fail("cors.enabled", "expected a boolean");

  if (allowedOrigins === "*") {
    if (allowCredentials) fail("cors.allowedOrigins", 'credentials are not allowed with allowedOrigins: "*"');
  } else {
    if (!Array.isArray(allowedOrigins) || allowedOrigins.length === 0) {
      fail("cors.allowedOrigins", 'expected "*" or a non-empty array of origins');
    }
    for (const origin of allowedOrigins) {
      if (origin === "*") {
        fail("cors.allowedOrigins", 'use the single value "*" instead of mixing it with explicit origins');
      }
      if (typeof origin !== "string" || !ORIGIN.test(origin)) {
        fail("cors.allowedOrigins", `"${origin}" is not a valid origin (expected scheme://host[:port], no path)`);
      }
    }
  }
  for (const method of allowedMethods) {
    if (!HTTP_METHODS.has(method)) fail("cors.allowedMethods", `"${method}" is not a valid HTTP method`);
  }
  for (const header of allowedHeaders) {
    if (!HEADER_NAME.test(header)) fail("cors.allowedHeaders", `"${header}" is not a valid header name`);
  }
  if (typeof allowCredentials !== "boolean") fail("cors.allowCredentials", "expected a boolean");
}

function validateUploads(config: FrameworkConfig): void {
  const directory = requireNonEmptyString("uploads.directory", config.uploads.directory);
  if (directory.includes("\0")) fail("uploads.directory", "must not contain NUL characters");
  if (directory === "/") fail("uploads.directory", 'refusing to use "/" as the upload directory');
  requireIntInRange("uploads.maxFileSize", config.uploads.maxFileSize, 1, 1024 * 1024 * 1024);
  const types = config.uploads.allowedMimeTypes;
  if (!Array.isArray(types) || types.length === 0) {
    fail("uploads.allowedMimeTypes", "expected a non-empty array of MIME types");
  }
  for (const type of types) {
    if (type === "*/*") continue;
    if (typeof type !== "string" || !MIME_TYPE.test(type)) {
      fail("uploads.allowedMimeTypes", `"${type}" is not a valid MIME type (expected "type/subtype" or "type/*")`);
    }
  }
}

function validateSecurityHeaders(config: FrameworkConfig): void {
  const { enabled, headers } = config.securityHeaders;
  if (typeof enabled !== "boolean") fail("securityHeaders.enabled", "expected a boolean");
  if (headers === null || typeof headers !== "object" || Array.isArray(headers)) {
    fail("securityHeaders.headers", "expected a name -> value object");
  }
  for (const [name, value] of Object.entries(headers)) {
    if (!HEADER_NAME.test(name)) fail(`securityHeaders.headers.${name}`, "not a valid header name");
    if (typeof value !== "string" || !HEADER_VALUE.test(value)) {
      fail(`securityHeaders.headers.${name}`, "not a valid header value");
    }
  }
}

function validateRateLimit(config: FrameworkConfig): void {
  if (typeof config.rateLimit.enabled !== "boolean") fail("rateLimit.enabled", "expected a boolean");
  requireIntInRange("rateLimit.maxRequests", config.rateLimit.maxRequests, 1, 1000000);
  requireIntInRange("rateLimit.windowSeconds", config.rateLimit.windowSeconds, 1, 86400);
}

function validateApi(config: FrameworkConfig): void {
  const version = requireNonEmptyString("api.version", config.api.version);
  if (!VERSION.test(version)) fail("api.version", `expected a token like "v1", got "${version}"`);
  const basePath = requireNonEmptyString("api.basePath", config.api.basePath);
  if (!URL_PATH.test(basePath) || (basePath.length > 1 && basePath.endsWith("/"))) {
    fail("api.basePath", 'expected an absolute path like "/api", without a trailing slash');
  }
}

// verifie la liste des contrôleurs fournie par l'application
function validateControllers(config: FrameworkConfig): void {
  const controllers = config.controllers;
  if (!Array.isArray(controllers)) {
    fail("controllers", "expected an array");
  }

  const names = new Set<string>();
  controllers.forEach((entry, index) => {
    const path = `controllers[${index}]`;
    const name = requireNonEmptyString(`${path}.name`, entry?.name);
    if (typeof entry.load !== "function") {
      fail(`${path}.load`, "expected a function");
    }
    if (names.has(name)) {
      fail(`${path}.name`, `duplicate controller name "${name}"`);
    }
    names.add(name);
  });
}

function warnAboutRiskySettings(config: FrameworkConfig): void {
  if (config.cors.allowedOrigins === "*") warn("cors.allowedOrigins", "CORS is open to every origin");
  if (config.uploads.allowedMimeTypes.includes("*/*")) warn("uploads.allowedMimeTypes", '"*/*" accepts every file type');
  if (!config.securityHeaders.enabled) warn("securityHeaders.enabled", "security headers are disabled");
  if (!config.rateLimit.enabled) warn("rateLimit.enabled", "rate limiting is disabled");
}