import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import { validateConfig } from "../../packages/framework/src/config/validate.ts";
import { ConfigError } from "../../packages/framework/src/config/errors.ts";
import { DEFAULT_CONFIG } from "../../packages/framework/src/config/default.ts";
import type { FrameworkConfig } from "../../packages/framework/src/config/types.ts";

const SECRET = "s".repeat(64);

function validConfig(): FrameworkConfig {
  const config = structuredClone(DEFAULT_CONFIG) as FrameworkConfig;
  config.auth.jwt.secret = SECRET;
  return config;
}

function expectConfigError(config: unknown, path: string, message?: string): void {
  let error: unknown;
  try {
    validateConfig(config as FrameworkConfig);
  } catch (caught) {
    error = caught;
  }
  expect(error, `expected validateConfig to reject "${path}"`).toBeInstanceOf(ConfigError);
  const configError = error as ConfigError;
  expect(configError.path).toBe(path);
  if (message !== undefined) {
    expect(configError.message).toBe(`[config] ${path}: ${message}`);
  }
}

describe("validateConfig", () => {
  let warn: MockInstance;

  beforeEach(() => {
    warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("accepts the default configuration once a JWT secret is provided", () => {
    expect(() => validateConfig(validConfig())).not.toThrow();
    expect(warn).not.toHaveBeenCalled();
  });

  describe("server", () => {
    it("rejects an empty host", () => {
      const config = validConfig();
      config.server.host = "";
      expectConfigError(config, "server.host", "expected a non-empty string");
    });

    it("rejects a whitespace-only host", () => {
      const config = validConfig();
      config.server.host = "   ";
      expectConfigError(config, "server.host", "expected a non-empty string");
    });

    it("rejects a non-string host", () => {
      const config = validConfig();
      (config.server as { host: unknown }).host = 42;
      expectConfigError(config, "server.host", "expected a non-empty string");
    });

    it("rejects port 0", () => {
      const config = validConfig();
      config.server.port = 0;
      expectConfigError(config, "server.port", "expected an integer between 1 and 65535, got 0");
    });

    it("rejects port 65536", () => {
      const config = validConfig();
      config.server.port = 65536;
      expectConfigError(config, "server.port", "expected an integer between 1 and 65535, got 65536");
    });

    it("rejects a non-integer port", () => {
      const config = validConfig();
      config.server.port = 8000.5;
      expectConfigError(config, "server.port", "expected an integer, got 8000.5");
    });

    it("rejects a non-numeric port", () => {
      const config = validConfig();
      (config.server as { port: unknown }).port = "8000";
      expectConfigError(config, "server.port", 'expected an integer, got "8000"');
    });
  });

  describe("database", () => {
    it("rejects an empty user", () => {
      const config = validConfig();
      config.database.user = "";
      expectConfigError(config, "database.user", "expected a non-empty string");
    });

    it("rejects a non-string host", () => {
      const config = validConfig();
      (config.database as { host: unknown }).host = 42;
      expectConfigError(config, "database.host", "expected a non-empty string");
    });

    it("rejects an empty database name", () => {
      const config = validConfig();
      config.database.database = "";
      expectConfigError(config, "database.database", "expected a non-empty string");
    });

    it("rejects a non-string password", () => {
      const config = validConfig();
      (config.database as { password: unknown }).password = null;
      expectConfigError(config, "database.password", "expected a string");
    });

    it("warns on an empty password but accepts it", () => {
      const config = validConfig();
      config.database.password = "";
      expect(() => validateConfig(config)).not.toThrow();
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0][0] as string).toContain("database.password");
    });

    it("rejects port 0", () => {
      const config = validConfig();
      config.database.port = 0;
      expectConfigError(config, "database.port", "expected an integer between 1 and 65535, got 0");
    });
  });

  describe("auth", () => {
    it("rejects a missing secret", () => {
      const config = validConfig();
      config.auth.jwt.secret = null;
      expectConfigError(config, "auth.jwt.secret", "expected a non-empty string");
    });

    it("rejects a secret containing whitespace", () => {
      const config = validConfig();
      config.auth.jwt.secret = "abc def";
      expectConfigError(config, "auth.jwt.secret", "must not contain whitespace or control characters");
    });

    it("warns on a short secret but accepts it", () => {
      const config = validConfig();
      config.auth.jwt.secret = "a".repeat(31);
      expect(() => validateConfig(config)).not.toThrow();
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0][0] as string).toContain("secret is short");
    });

    it("rejects tokenLifetime 0", () => {
      const config = validConfig();
      config.auth.jwt.tokenLifetime = 0;
      expectConfigError(config, "auth.jwt.tokenLifetime", "expected an integer between 1 and 604800, got 0");
    });

    it("rejects a tokenLifetime above one week", () => {
      const config = validConfig();
      config.auth.jwt.tokenLifetime = 604801;
      expectConfigError(config, "auth.jwt.tokenLifetime", "expected an integer between 1 and 604800, got 604801");
    });

    it("rejects costFactor 3", () => {
      const config = validConfig();
      config.auth.password.costFactor = 3;
      expectConfigError(config, "auth.password.costFactor", "expected an integer between 4 and 15, got 3");
    });

    it("rejects costFactor 16", () => {
      const config = validConfig();
      config.auth.password.costFactor = 16;
      expectConfigError(config, "auth.password.costFactor", "expected an integer between 4 and 15, got 16");
    });
  });

  describe("cors", () => {
    it("rejects a non-boolean enabled", () => {
      const config = validConfig();
      (config.cors as { enabled: unknown }).enabled = "yes";
      expectConfigError(config, "cors.enabled", "expected a boolean");
    });

    it("rejects wildcard origins combined with credentials", () => {
      const config = validConfig();
      config.cors.allowedOrigins = "*";
      config.cors.allowCredentials = true;
      expectConfigError(config, "cors.allowedOrigins", 'credentials are not allowed with allowedOrigins: "*"');
    });

    it("accepts wildcard origins without credentials", () => {
      const config = validConfig();
      config.cors.allowedOrigins = "*";
      expect(() => validateConfig(config)).not.toThrow();
    });

    it("rejects a non-array origins list", () => {
      const config = validConfig();
      (config.cors as { allowedOrigins: unknown }).allowedOrigins = null;
      expectConfigError(config, "cors.allowedOrigins", 'expected "*" or a non-empty array of origins');
    });

    it("rejects an empty origins list", () => {
      const config = validConfig();
      config.cors.allowedOrigins = [];
      expectConfigError(config, "cors.allowedOrigins", 'expected "*" or a non-empty array of origins');
    });

    it("rejects a wildcard mixed with explicit origins", () => {
      const config = validConfig();
      config.cors.allowedOrigins = ["*"];
      expectConfigError(config, "cors.allowedOrigins", 'use the single value "*" instead of mixing it with explicit origins');
    });

    it("rejects a non-string origin", () => {
      const config = validConfig();
      config.cors.allowedOrigins = ["42"];
      expectConfigError(config, "cors.allowedOrigins", '"42" is not a valid origin (expected scheme://host[:port], no path)');
    });

    it("rejects an unsupported scheme", () => {
      const config = validConfig();
      config.cors.allowedOrigins = ["ftp://example.com"];
      expectConfigError(config, "cors.allowedOrigins", '"ftp://example.com" is not a valid origin (expected scheme://host[:port], no path)');
    });

    it("rejects an origin containing a path", () => {
      const config = validConfig();
      config.cors.allowedOrigins = ["https://example.com/app"];
      expectConfigError(config, "cors.allowedOrigins", '"https://example.com/app" is not a valid origin (expected scheme://host[:port], no path)');
    });

    it("accepts origins with an explicit port", () => {
      const config = validConfig();
      config.cors.allowedOrigins = ["https://api.example.com:8443"];
      expect(() => validateConfig(config)).not.toThrow();
    });

    it("rejects an unknown HTTP method", () => {
      const config = validConfig();
      config.cors.allowedMethods = ["FOO"];
      expectConfigError(config, "cors.allowedMethods", '"FOO" is not a valid HTTP method');
    });

    it("rejects an invalid header name", () => {
      const config = validConfig();
      config.cors.allowedHeaders = ["Content Type"];
      expectConfigError(config, "cors.allowedHeaders", '"Content Type" is not a valid header name');
    });

    it("rejects a non-boolean allowCredentials", () => {
      const config = validConfig();
      (config.cors as { allowCredentials: unknown }).allowCredentials = "yes";
      expectConfigError(config, "cors.allowCredentials", "expected a boolean");
    });
  });

  describe("uploads", () => {
    it("rejects an empty directory", () => {
      const config = validConfig();
      config.uploads.directory = "";
      expectConfigError(config, "uploads.directory", "expected a non-empty string");
    });

    it("rejects a directory containing NUL characters", () => {
      const config = validConfig();
      config.uploads.directory = "uploads\0evil";
      expectConfigError(config, "uploads.directory", "must not contain NUL characters");
    });

    it('refuses "/" as the upload directory', () => {
      const config = validConfig();
      config.uploads.directory = "/";
      expectConfigError(config, "uploads.directory", 'refusing to use "/" as the upload directory');
    });

    it("rejects maxFileSize 0", () => {
      const config = validConfig();
      config.uploads.maxFileSize = 0;
      expectConfigError(config, "uploads.maxFileSize", "expected an integer between 1 and 1073741824, got 0");
    });

    it("rejects a maxFileSize above 1 GiB", () => {
      const config = validConfig();
      config.uploads.maxFileSize = 1073741825;
      expectConfigError(config, "uploads.maxFileSize", "expected an integer between 1 and 1073741824, got 1073741825");
    });

    it("rejects a non-array MIME type list", () => {
      const config = validConfig();
      (config.uploads as { allowedMimeTypes: unknown }).allowedMimeTypes = null;
      expectConfigError(config, "uploads.allowedMimeTypes", "expected a non-empty array of MIME types");
    });

    it("rejects an empty MIME type list", () => {
      const config = validConfig();
      config.uploads.allowedMimeTypes = [];
      expectConfigError(config, "uploads.allowedMimeTypes", "expected a non-empty array of MIME types");
    });

    it("rejects a non-string MIME type", () => {
      const config = validConfig();
      config.uploads.allowedMimeTypes = ["42"];
      expectConfigError(config, "uploads.allowedMimeTypes", '"42" is not a valid MIME type (expected "type/subtype" or "type/*")');
    });

    it("rejects a MIME type without a subtype", () => {
      const config = validConfig();
      config.uploads.allowedMimeTypes = ["nope"];
      expectConfigError(config, "uploads.allowedMimeTypes", '"nope" is not a valid MIME type (expected "type/subtype" or "type/*")');
    });

    it("accepts a wildcard subtype", () => {
      const config = validConfig();
      config.uploads.allowedMimeTypes = ["image/*"];
      expect(() => validateConfig(config)).not.toThrow();
    });

    it("accepts the wildcard MIME type but warns about it", () => {
      const config = validConfig();
      config.uploads.allowedMimeTypes = ["*/*"];
      expect(() => validateConfig(config)).not.toThrow();
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0][0] as string).toContain("uploads.allowedMimeTypes");
    });
  });

  describe("securityHeaders", () => {
    it("rejects a non-boolean enabled", () => {
      const config = validConfig();
      (config.securityHeaders as { enabled: unknown }).enabled = 1;
      expectConfigError(config, "securityHeaders.enabled", "expected a boolean");
    });

    it("rejects null headers", () => {
      const config = validConfig();
      (config.securityHeaders as { headers: unknown }).headers = null;
      expectConfigError(config, "securityHeaders.headers", "expected a name -> value object");
    });

    it("rejects non-object headers", () => {
      const config = validConfig();
      (config.securityHeaders as { headers: unknown }).headers = "nope";
      expectConfigError(config, "securityHeaders.headers", "expected a name -> value object");
    });

    it("rejects array headers", () => {
      const config = validConfig();
      (config.securityHeaders as { headers: unknown }).headers = [];
      expectConfigError(config, "securityHeaders.headers", "expected a name -> value object");
    });

    it("accepts empty headers", () => {
      const config = validConfig();
      config.securityHeaders.headers = {};
      expect(() => validateConfig(config)).not.toThrow();
    });

    it("rejects an invalid header name", () => {
      const config = validConfig();
      config.securityHeaders.headers = { "Content Type": "x" };
      expectConfigError(config, "securityHeaders.headers.Content Type", "not a valid header name");
    });

    it("rejects a non-string header value", () => {
      const config = validConfig();
      (config.securityHeaders as { headers: unknown }).headers = { "X-Test": 42 };
      expectConfigError(config, "securityHeaders.headers.X-Test", "not a valid header value");
    });

    it("rejects a header value containing a newline", () => {
      const config = validConfig();
      config.securityHeaders.headers = { "X-Test": "a\nb" };
      expectConfigError(config, "securityHeaders.headers.X-Test", "not a valid header value");
    });
  });

  describe("rateLimit", () => {
    it("rejects a non-boolean enabled", () => {
      const config = validConfig();
      (config.rateLimit as { enabled: unknown }).enabled = 1;
      expectConfigError(config, "rateLimit.enabled", "expected a boolean");
    });

    it("rejects maxRequests 0", () => {
      const config = validConfig();
      config.rateLimit.maxRequests = 0;
      expectConfigError(config, "rateLimit.maxRequests", "expected an integer between 1 and 1000000, got 0");
    });

    it("rejects maxRequests above one million", () => {
      const config = validConfig();
      config.rateLimit.maxRequests = 1000001;
      expectConfigError(config, "rateLimit.maxRequests", "expected an integer between 1 and 1000000, got 1000001");
    });

    it("rejects windowSeconds 0", () => {
      const config = validConfig();
      config.rateLimit.windowSeconds = 0;
      expectConfigError(config, "rateLimit.windowSeconds", "expected an integer between 1 and 86400, got 0");
    });

    it("rejects windowSeconds above one day", () => {
      const config = validConfig();
      config.rateLimit.windowSeconds = 86401;
      expectConfigError(config, "rateLimit.windowSeconds", "expected an integer between 1 and 86400, got 86401");
    });
  });

  describe("api", () => {
    it("rejects an empty version", () => {
      const config = validConfig();
      config.api.version = "";
      expectConfigError(config, "api.version", "expected a non-empty string");
    });

    it("rejects a whitespace-only version", () => {
      const config = validConfig();
      config.api.version = "  ";
      expectConfigError(config, "api.version", "expected a non-empty string");
    });

    it("accepts v-prefixed integers, including multi-digit ones", () => {
      const config = validConfig();
      config.api.version = "v10";
      expect(() => validateConfig(config)).not.toThrow();
    });

    it("rejects dotted versions like v1.2", () => {
      const config = validConfig();
      config.api.version = "v1.2";
      expectConfigError(config, "api.version", 'expected a token like "v1", got "v1.2"');
    });

    it("rejects v0", () => {
      const config = validConfig();
      config.api.version = "v0";
      expectConfigError(config, "api.version", 'expected a token like "v1", got "v0"');
    });

    it("rejects zero-padded versions like v01", () => {
      const config = validConfig();
      config.api.version = "v01";
      expectConfigError(config, "api.version", 'expected a token like "v1", got "v01"');
    });

    it("rejects a bare v without an integer", () => {
      const config = validConfig();
      config.api.version = "v";
      expectConfigError(config, "api.version", 'expected a token like "v1", got "v"');
    });

    it("rejects versions without the v prefix", () => {
      const config = validConfig();
      config.api.version = "1";
      expectConfigError(config, "api.version", 'expected a token like "v1", got "1"');
    });

    it("rejects an uppercase prefix", () => {
      const config = validConfig();
      config.api.version = "V1";
      expectConfigError(config, "api.version", 'expected a token like "v1", got "V1"');
    });

    it("rejects trailing characters after the integer", () => {
      const config = validConfig();
      config.api.version = "v1abc";
      expectConfigError(config, "api.version", 'expected a token like "v1", got "v1abc"');
    });

    it("rejects a version containing spaces", () => {
      const config = validConfig();
      config.api.version = "v 1";
      expectConfigError(config, "api.version", 'expected a token like "v1", got "v 1"');
    });

    it("rejects an empty basePath", () => {
      const config = validConfig();
      config.api.basePath = "";
      expectConfigError(config, "api.basePath", "expected a non-empty string");
    });

    it("rejects a relative basePath", () => {
      const config = validConfig();
      config.api.basePath = "api";
      expectConfigError(config, "api.basePath", 'expected an absolute path like "/api", without a trailing slash');
    });

    it("rejects a basePath with a trailing slash", () => {
      const config = validConfig();
      config.api.basePath = "/api/";
      expectConfigError(config, "api.basePath", 'expected an absolute path like "/api", without a trailing slash');
    });

    it('accepts the root basePath "/"', () => {
      const config = validConfig();
      config.api.basePath = "/";
      expect(() => validateConfig(config)).not.toThrow();
    });
  });

  describe("risky settings warnings", () => {
    it("warns once per risky setting, in declaration order", () => {
      const config = validConfig();
      config.cors.allowedOrigins = "*";
      config.uploads.allowedMimeTypes = ["*/*"];
      config.securityHeaders.enabled = false;
      config.rateLimit.enabled = false;
      validateConfig(config);
      expect(warn).toHaveBeenCalledTimes(4);
      const messages = warn.mock.calls.map((call) => call[0] as string);
      expect(messages[0]).toContain("cors.allowedOrigins");
      expect(messages[1]).toContain("uploads.allowedMimeTypes");
      expect(messages[2]).toContain("securityHeaders.enabled");
      expect(messages[3]).toContain("rateLimit.enabled");
    });
  });
});
