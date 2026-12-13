import type { RouteInfo } from "./types.ts";

const listRoute: Record<string, RouteInfo[]> = {};

function addRoute(controller: string, info: RouteInfo): void {
  (listRoute[controller] ??= []).push(info);
}

function clearRoutes(): void {
  for (const key of Object.keys(listRoute)) delete listRoute[key];
}

type RouteResult = {
  controller: string;
  action: string;
  params: Record<string, string>;
};

function router(url: URL, method: string): RouteResult | null {
  const pathname = url.pathname;

  for (const [controller, routes] of Object.entries(listRoute)) {
    for (const route of routes) {
      if (route.method !== method) continue;
      if (!hasParams(route.path) && route.path === pathname) {
        return { controller, action: route.action, params: {} };
      }
    }
  }

  for (const [controller, routes] of Object.entries(listRoute)) {
    for (const route of routes) {
      if (route.method !== method) continue;
      if (!hasParams(route.path)) continue;

      const compiled = compilePattern(route.path);
      const match = compiled.regex.exec(pathname);
      if (match) {
        const params = Object.fromEntries(
          compiled.names.map((name, i) => [name, match[i + 1] ?? ""])
        );
        return { controller, action: route.action, params };
      }
    }
  }

  return null;
}

function hasParams(path: string): boolean {
  return path.includes("{");
}

function compilePattern(path: string): { regex: RegExp; names: string[] } {
  const names: string[] = [];
  const segments = path.split(/(\{[^}]+\})/g);

  let pattern = "";
  for (const seg of segments) {
    const paramMatch = /^\{(\w+)(\+)?\}$/.exec(seg);
    if (paramMatch) {
      const [, name, tail] = paramMatch;
      names.push(name);
      pattern += tail === "+" ? "(.+)" : "([^/]+)";
    } else {
      pattern += seg.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    }
  }

  return { regex: new RegExp(`^${pattern}$`), names };
}

export default router;
export { router, listRoute, addRoute, clearRoutes };
