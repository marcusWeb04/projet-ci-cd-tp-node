import type {RouteInfo } from "@ohrapif/framework/src/router/types.ts";

// Liste des routes (contrôleur → routes), c'est ici que l'on déclare nos routes
export const listRoute: Record<string, RouteInfo[]> =
    {
        "ExempleController": [
            {
                "method": "GET",
                "path": "/exemple/ping",
                "name": "exemple_ping",
                "action": "ping",
            },
            {
                "method": "GET",
                "path": "/exemple",
                "name": "exemple_index",
                "action": "index",
            },
            {
                "method": "GET",
                "path": "/exemple/all",
                "name": "exemple_all",
                "action": "all",
            },
            {
                "method": "GET",
                "path": "/exemple/:id",
                "name": "exemple_id",
                "action": "getId",
            },
            {
                "method": "POST",
                "path": "/exemple",
                "name": "exemple_add",
                "action": "add",
            },
            {
                "method": "PATCH",
                "path": "/exemple/:id",
                "name": "exemple_patch",
                "action": "patch",
            },
            {
                "method": "PUT",
                "path": "/exemple/:id",
                "name": "exemple_replace",
                "action": "replace",
            },
            {
                "method": "DELETE",
                "path": "/exemple/:id",
                "name": "exemple_delete",
                "action": "remove",
            }
        ]
    };