import { FileRoute } from "./config.ts";
import { readFileSync } from "node:fs";

interface RouteInfo {
  method: string;
  path: string;
  name?: string;
  action: string;
}

// lu une seule fois, au chargement du module
const listRoute: Record<string, RouteInfo[]> = JSON.parse(readFileSync(FileRoute, "utf8"));

export default function router(url: URL, method: string) {
  const pathname = url.pathname;
  let dynamique = null;

  for (const [controller, routes] of Object.entries(listRoute)) {
    for (const route of routes) {
      if (route.method !== method) continue;

      // 1. correspondance exacte : prioritaire
      if (route.path === pathname) {
        return { controller, action: route.action, params: {} };
      }

      // 2. correspondance dynamique (/exemple/:id), mémorisée pour plus tard
      if (!dynamique && route.path.includes(":")) {
        const noms: string[] = [];
        const pattern = route.path.replace(/:(\w+)/g, (_, nom) => {
          noms.push(nom);
          return "([^/]+)";
        });
        const match = new RegExp(`^${pattern}$`).exec(pathname);

        if (match) {
          const params = Object.fromEntries(noms.map((nom, i) => [nom, match[i + 1]]));
          dynamique = { controller, action: route.action, params };
        }
      }
    }
  }

  // On renvoie à la route la plus proche  
  return dynamique;
}