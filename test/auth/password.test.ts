import { describe, expect, it } from "vitest";
import { createPasswordHasher } from "../../packages/framework/src/auth/password.ts";

// cost factor 4 is bcrypt's minimum: keeps each test fast
// (the config validator enforces the 4-15 range for real deployments)
describe("createPasswordHasher", () => {
  const hasher = createPasswordHasher(4);

  it("returns a hasher implementing the interface", () => {
    expect(typeof hasher.hash).toBe("function");
    expect(typeof hasher.verify).toBe("function");
  });

  it("hashes with the configured cost factor", async () => {
    const hash = await hasher.hash("correct horse");
    expect(typeof hash).toBe("string");
    expect(hash).toMatch(/^\$2[aby]\$04\$/);
  });

  it("verifies the correct password against its hash", async () => {
    const hash = await hasher.hash("correct horse");
    await expect(hasher.verify("correct horse", hash)).resolves.toBe(true);
  });

  it("rejects a wrong password", async () => {
    const hash = await hasher.hash("correct horse");
    await expect(hasher.verify("wrong horse", hash)).resolves.toBe(false);
  });

  it("uses a random salt so identical passwords hash differently", async () => {
    const a = await hasher.hash("same-password");
    const b = await hasher.hash("same-password");
    expect(a).not.toBe(b);
    await expect(hasher.verify("same-password", a)).resolves.toBe(true);
    await expect(hasher.verify("same-password", b)).resolves.toBe(true);
  });
});
