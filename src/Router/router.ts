import { Route } from "../Interface/InterfaceRoute.ts";

export function routePublic(path: string, listRoute: Route[] = []): boolean {
    for (const item of listRoute) {
        if (item.route === path) {
            return true;
        }
    }
    return false;
}