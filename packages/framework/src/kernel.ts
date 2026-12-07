import http from "node:http";
import type { FrameworkConfig } from "./config/index.ts";
import { validateConfig } from "./config/validate.ts";
import type { Router } from "./router/types.ts";
import { router } from "./router/router.ts";
import { loadController } from "./controllers/loader.ts";
import { testConnection } from "./database/connection.ts";
import { createDispatcher } from "./server/dispatcher.ts";

export class Kernel {
  readonly config: FrameworkConfig;
  readonly router: Router;

  private server: http.Server | undefined;
  private booted = false;

  constructor(config: FrameworkConfig) {
    validateConfig(config);
    this.config = config;
    this.router = router;
  }

  async boot(): Promise<void> {
    if (this.booted) return;

    const isDbValid = await testConnection(this.config.database);
    if (!isDbValid) {
      throw new Error("Database connection failed");
    }

    this.booted = true;
  }

  async listen(): Promise<void> {
    await this.boot();
    if (this.server) return;

    this.server = http.createServer(createDispatcher({
      router: this.router,
      loadController,
    }))

    await new Promise<void>((resolve, reject) => {
      const onError = (err: Error) => reject(err);
      this.server!.once("error", onError);
      this.server!.listen(this.config.server.port, this.config.server.host, () => {
        this.server!.off("error", onError);
        resolve();
      });
    });

    process.once("SIGINT", () => void this.shutdown());
    process.once("SIGTERM", () => void this.shutdown());

    console.log(`Server listening on http://${this.config.server.host}:${this.config.server.port}`);
  }

  async shutdown(): Promise<void> {
    if (!this.server) return;
    const server = this.server;
    this.server = undefined;

    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

export function createKernel(config: FrameworkConfig): Kernel {
  return new Kernel(config);
}
