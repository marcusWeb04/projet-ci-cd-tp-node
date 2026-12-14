import { addRoute } from "@ohrapif/framework";

addRoute("ExempleController", { method: "GET", path: "/exemple/ping", name: "exemple_ping", action: "ping" });
addRoute("ExempleController", { method: "GET", path: "/exemple", name: "exemple_index", action: "index" });
addRoute("ExempleController", { method: "GET", path: "/exemple/all", name: "exemple_all", action: "all" });
addRoute("ExempleController", { method: "GET", path: "/exemple/{id}", name: "exemple_id", action: "getId" });
addRoute("ExempleController", { method: "POST", path: "/exemple", name: "exemple_add", action: "add" });
addRoute("ExempleController", { method: "PATCH", path: "/exemple/{id}", name: "exemple_patch", action: "patch" });
addRoute("ExempleController", { method: "PUT", path: "/exemple/{id}", name: "exemple_replace", action: "replace" });
addRoute("ExempleController", { method: "DELETE", path: "/exemple/{id}", name: "exemple_delete", action: "remove" });

addRoute("UserController", { method: "GET", path: "/users", name: "users_index", action: "index" });
addRoute("UserController", { method: "GET", path: "/users/{id}", name: "users_show", action: "show" });
