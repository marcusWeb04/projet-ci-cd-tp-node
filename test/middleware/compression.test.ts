// tests/middleware/compression.test.ts
import { describe, it, expect, vi } from "vitest";
import { compression } from "../../packages/framework/src/middleware/compression.ts";
import { createMockContext, createMockReadableStream } from "./helpers.ts";
import { gunzipSync, brotliDecompressSync, inflateSync } from "node:zlib";

describe("Compression", () => {
  it("passes through when disabled", async () => {
    const middleware = compression({ enabled: false, threshold: 1024 });
    const ctx = createMockContext();
    const next = vi.fn();

    await middleware(ctx, next);

    expect(next).toHaveBeenCalled();
  });

  it("passes through when no Accept-Encoding header", async () => {
    const middleware = compression({ enabled: true, threshold: 1024 });
    const ctx = createMockContext();
    const next = vi.fn();

    await middleware(ctx, next);

    expect(next).toHaveBeenCalled();
  });

  it("negotiates brotli when supported", async () => {
    const middleware = compression({ enabled: true, threshold: 10 });
    const ctx = createMockContext();
    ctx.req.headers["accept-encoding"] = "gzip, deflate, br";

    const respondSpy = vi.fn();
    ctx.respond = respondSpy;

    await middleware(ctx, async () => {
      ctx.respond(200, "a".repeat(100));
    });

    expect(respondSpy).toHaveBeenCalledWith(
      200,
      expect.any(Buffer),
      expect.objectContaining({ "Content-Encoding": "br" })
    );
  });

  it("negotiates gzip when brotli not supported", async () => {
    const middleware = compression({ enabled: true, threshold: 10 });
    const ctx = createMockContext();
    ctx.req.headers["accept-encoding"] = "gzip, deflate";

    const respondSpy = vi.fn();
    ctx.respond = respondSpy;

    await middleware(ctx, async () => {
      ctx.respond(200, "a".repeat(100));
    });

    expect(respondSpy).toHaveBeenCalledWith(
      200,
      expect.any(Buffer),
      expect.objectContaining({ "Content-Encoding": "gzip" })
    );
  });

  it("negotiates deflate when others not supported", async () => {
    const middleware = compression({ enabled: true, threshold: 10 });
    const ctx = createMockContext();
    ctx.req.headers["accept-encoding"] = "deflate";

    const respondSpy = vi.fn();
    ctx.respond = respondSpy;

    await middleware(ctx, async () => {
      ctx.respond(200, "a".repeat(100));
    });

    expect(respondSpy).toHaveBeenCalledWith(
      200,
      expect.any(Buffer),
      expect.objectContaining({ "Content-Encoding": "deflate" })
    );
  });

  it("sets Vary header", async () => {
    const middleware = compression({ enabled: true, threshold: 10 });
    const ctx = createMockContext();
    ctx.req.headers["accept-encoding"] = "gzip";

    await middleware(ctx, vi.fn());

    expect(ctx.res.getHeader("Vary")).toBe("Accept-Encoding");
  });

  it("appends to existing Vary header", async () => {
    const middleware = compression({ enabled: true, threshold: 10 });
    const ctx = createMockContext();
    ctx.req.headers["accept-encoding"] = "gzip";
    ctx.res.setHeader("Vary", "Origin");

    await middleware(ctx, vi.fn());

    expect(ctx.res.getHeader("Vary")).toBe("Origin, Accept-Encoding");
  });

  it("does not duplicate Accept-Encoding in an existing Vary header", async () => {
    const middleware = compression({ enabled: true, threshold: 10 });
    const ctx = createMockContext();
    ctx.res.setHeader("Vary", "Origin, Accept-Encoding");

    await middleware(ctx, vi.fn());

    expect(ctx.res.getHeader("Vary")).toBe("Origin, Accept-Encoding");
  });

  it("does not compress below threshold", async () => {
    const middleware = compression({ enabled: true, threshold: 1000 });
    const ctx = createMockContext();
    ctx.req.headers["accept-encoding"] = "gzip";

    const respondSpy = vi.fn();
    ctx.respond = respondSpy;

    await middleware(ctx, async () => {
      ctx.respond(200, "small");
    });

    expect(respondSpy).toHaveBeenCalledWith(
      200,
      "small",
      expect.not.objectContaining({ "Content-Encoding": expect.anything() })
    );
  });

  it("compresses string body above threshold", async () => {
    const middleware = compression({ enabled: true, threshold: 10 });
    const ctx = createMockContext();
    ctx.req.headers["accept-encoding"] = "gzip";

    const respondSpy = vi.fn();
    ctx.respond = respondSpy;

    const original = "a".repeat(100);
    await middleware(ctx, async () => {
      ctx.respond(200, original);
    });

    const compressed = respondSpy.mock.calls[0][1];
    const decompressed = gunzipSync(compressed).toString();
    expect(decompressed).toBe(original);
  });

  it("compresses Buffer body above threshold", async () => {
    const middleware = compression({ enabled: true, threshold: 10 });
    const ctx = createMockContext();
    ctx.req.headers["accept-encoding"] = "br";

    const respondSpy = vi.fn();
    ctx.respond = respondSpy;

    const original = Buffer.from("b".repeat(100));
    await middleware(ctx, async () => {
      ctx.respond(200, original);
    });

    const compressed = respondSpy.mock.calls[0][1];
    const decompressed = brotliDecompressSync(compressed);
    expect(decompressed.toString()).toBe(original.toString());
  });

  it("compresses Readable stream body", async () => {
    const middleware = compression({ enabled: true, threshold: 10 });
    const ctx = createMockContext();
    ctx.req.headers["accept-encoding"] = "deflate";

    const respondSpy = vi.fn();
    ctx.respond = respondSpy;

    const stream = createMockReadableStream("c".repeat(100));
    await middleware(ctx, async () => {
      ctx.respond(200, stream);
    });

    expect(respondSpy).toHaveBeenCalledWith(
      200,
      expect.any(Object), // Stream
      expect.objectContaining({ "Content-Encoding": "deflate" })
    );
  });

  it.each(["br", "gzip"])("compresses streams using %s", async (encoding) => {
    const middleware = compression({ enabled: true, threshold: 10 });
    const ctx = createMockContext();
    ctx.req.headers["accept-encoding"] = encoding;
    const respond = vi.fn();

    ctx.respond = respond;
    await middleware(ctx, async () => {
      ctx.respond(200, createMockReadableStream("stream"));
    });

    expect(respond).toHaveBeenCalledWith(
      200,
      expect.any(Object),
      expect.objectContaining({ "Content-Encoding": encoding }),
    );
  });

  it("passes non-string, non-buffer bodies through", async () => {
    const middleware = compression({ enabled: true, threshold: 1 });
    const ctx = createMockContext();
    ctx.req.headers["accept-encoding"] = "gzip";
    const respond = vi.fn();
    const body = { message: "json" };

    ctx.respond = respond;
    await middleware(ctx, async () => ctx.respond(200, body));

    expect(respond).toHaveBeenCalledWith(200, body, {});
  });

  it("removes Content-Length header", async () => {
    const middleware = compression({ enabled: true, threshold: 10 });
    const ctx = createMockContext();
    ctx.req.headers["accept-encoding"] = "gzip";

    const respondSpy = vi.fn();
    ctx.respond = respondSpy;

    await middleware(ctx, async () => {
      ctx.respond(200, "a".repeat(100), { "Content-Length": "100" });
    });

    expect(respondSpy).toHaveBeenCalledWith(
      200,
      expect.any(Buffer),
      expect.not.objectContaining({ "Content-Length": expect.anything() })
    );
  });
});
