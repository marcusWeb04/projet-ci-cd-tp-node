// packages/framework/src/kernel.ts
import http from "node:http";
import type { FrameworkConfig } from "./config/index.ts";
import { validateConfig } from "./config/validate.ts";
import type { Router } from "./router/types.ts";
import { router } from "./router/router.ts";
import { createControllerLoader } from "./controllers/loader.ts";
import type { ControllerLoader } from "./controllers/loader.ts";
import { testConnection } from "./database/connection.ts";
import { createDispatcher } from "./server/dispatcher.ts";

export class Kernel {
  readonly config: FrameworkConfig;
  readonly router: Router;

  private readonly loadController: ControllerLoader;
  private server: http.Server | undefined;
  private booted = false;
  private signalsRegistered = false;

  constructor(config: FrameworkConfig) {
    validateConfig(config);
    this.config = config;
    this.router = router;
    // La liste des contrôleurs est fournie par l'application
    this.loadController = createControllerLoader(config.controllers);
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

    const server = http.createServer(
      createDispatcher({
        router: this.router,
        loadController: this.loadController,
      }),
    );
    this.server = server;

    await new Promise<void>((resolve, reject) => {
      const onError = (err: Error) => reject(err);
      server.once("error", onError);
      server.listen(this.config.server.port, this.config.server.host, () => {
        server.off("error", onError);
        resolve();
      });
    });

    this.registerSignals();

    console.log(
      `Server listening on http://${this.config.server.host}:${this.config.server.port}`,
    );
  }

  async shutdown(): Promise<void> {
    if (!this.server) return;
    const server = this.server;
    this.server = undefined;

    await new Promise<void>((resolve) => {
      server.close(() => resolve());
      // Ferme les connexions keep-alive inactives pour ne pas rester bloqué
      server.closeIdleConnections();
    });
  }

  // Arrêt propre sur SIGINT / SIGTERM, puis fin du processus
  private registerSignals(): void {
    if (this.signalsRegistered) return;
    this.signalsRegistered = true;

    const stop = () => {
      void this.shutdown().then(() => process.exit(0));
    };
    process.once("SIGINT", stop);
    process.once("SIGTERM", stop);
  }
}

export function createKernel(config: FrameworkConfig): Kernel {
  return new Kernel(config);
}