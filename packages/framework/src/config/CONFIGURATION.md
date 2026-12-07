# Configuration

Pour se service du module de configuration du framework, il faut importer `defineConfig` depuis la bibliothéque

Exemple de configuration :
```ts
import { defineConfig } from "@ohrapif/framework/config";

export const appConfig = defineConfig({
  server: { host: "127.0.0.1", port: 8000 },
  database: {
    user: "postgres",
    password: "98765432",
    host: "localhost",
    port: 5432,
    database: "app",
  },
  auth: {
    jwt: { secret: "un-secret-assez-long-pour-ne-pas-etre-compromis-1212", tokenLifetime: 3600 },
    password: { costFactor: 12 },
  },
  cors: { 
    allowedOrigins: ["http://localhost:5173"],
    allowedMethods: ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"]
  },
  uploads: { maxFileSize: 10 * 1024 * 1024, allowedMimeTypes: ["image/*", "application/pdf"] },
  rateLimit: { maxRequests: 200, windowSeconds: 60 },
  api: { version: "v1", basePath: "/api" },
});
```

> Chaque champs est optionnel, si un champ est non précisé, les valeurs par defaut seront utilisées
> En cas de configuration vulnérable, des alertes sont envoyées (secret non changé, limitation de requete désactivée...)
