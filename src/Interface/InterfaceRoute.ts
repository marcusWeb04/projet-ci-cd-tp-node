import type { Handler } from "../types.ts";

export interface Route {
    route: string;
    controller: Handler;
}