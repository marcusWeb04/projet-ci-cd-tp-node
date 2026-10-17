import { FileRoute } from "./config.ts";
import { readFileSync } from "node:fs";

interface RouteInfo {
  method: string;
  path: string;
  name?: string;
  action: string;
}

// Table des routes (contrôleur → routes), lue une seule fois au chargement du module
const listRoute: Record<string, RouteInfo[]> = JSON.parse(readFileSync(FileRoute, "utf8"));

// Trouve le contrôleur, l'action et les paramètres correspondant à une requête.
export default function router(url: URL, method: string) {
  const pathname = url.pathname;
  // première route dynamique qui correspond (ex: /exemple/:id)
  let dynamique = null;

  for (const [controller, routes] of Object.entries(listRoute)) {
    for (const route of routes) {
      // On ignore les routes dont la méthode HTTP ne correspond pas
      if (route.method !== method) continue;

      // 1. correspondance exacte : prioritaire
      if (route.path === pathname) {
        return { controller, action: route.action, params: {} };
      }

      // 2. correspondance dynamique (/exemple/:id), mémorisée pour plus tard
      if (!dynamique && route.path.includes(":")) {
        const names: string[] = [];
        // Transforme "/exemple/:id" en regex "/exemple/([^/]+)" et note les noms des paramètres
        const pattern = route.path.replace(/:(\w+)/g, (_, nom) => {
          names.push(nom);
          return "([^/]+)";
        });
        const match = new RegExp(`^${pattern}$`).exec(pathname);

        if (match) {
          // Associe chaque nom à la valeur trouvée dans l'URL : { id: "42" }
          const params = Object.fromEntries(names.map((nom, i) => [nom, match[i + 1]]));
          dynamique = { controller, action: route.action, params };
        }
      }
    }
  }

  // On renvoie à la route la plus proche ou null 
  return dynamique;
}