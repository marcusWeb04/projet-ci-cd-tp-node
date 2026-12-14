// apps/api/src/routes.ts
import { addRoute } from "@ohrapif/framework";

// --- ArticleController ---
addRoute("ArticleController", { method: "GET", path: "/articles", name: "article_all", action: "all" });
addRoute("ArticleController", { method: "GET", path: "/articles/{id}", name: "article_id", action: "getId" });
addRoute("ArticleController", { method: "POST", path: "/articles", name: "article_add", action: "add" });
addRoute("ArticleController", { method: "PATCH", path: "/articles/{id}", name: "article_patch", action: "patch" });
addRoute("ArticleController", { method: "PUT", path: "/articles/{id}", name: "article_replace", action: "replace" });
addRoute("ArticleController", { method: "DELETE", path: "/articles/{id}", name: "article_delete", action: "remove" });

// --- AuthorController ---
addRoute("AuthorController", { method: "GET", path: "/authors", name: "author_all", action: "all" });
addRoute("AuthorController", { method: "GET", path: "/authors/{id}", name: "author_id", action: "getId" });
addRoute("AuthorController", { method: "POST", path: "/authors", name: "author_add", action: "add" });
addRoute("AuthorController", { method: "PATCH", path: "/authors/{id}", name: "author_patch", action: "patch" });
addRoute("AuthorController", { method: "PUT", path: "/authors/{id}", name: "author_replace", action: "replace" });
addRoute("AuthorController", { method: "DELETE", path: "/authors/{id}", name: "author_delete", action: "remove" });

// --- BookController ---
addRoute("BookController", { method: "GET", path: "/books", name: "book_all", action: "all" });
addRoute("BookController", { method: "GET", path: "/books/{id}", name: "book_id", action: "getId" });
addRoute("BookController", { method: "POST", path: "/books", name: "book_add", action: "add" });
addRoute("BookController", { method: "PATCH", path: "/books/{id}", name: "book_patch", action: "patch" });
addRoute("BookController", { method: "PUT", path: "/books/{id}", name: "book_replace", action: "replace" });
addRoute("BookController", { method: "DELETE", path: "/books/{id}", name: "book_delete", action: "remove" });

// --- ReviewController ---
addRoute("ReviewController", { method: "GET", path: "/reviews", name: "review_all", action: "all" });
addRoute("ReviewController", { method: "GET", path: "/reviews/{id}", name: "review_id", action: "getId" });
addRoute("ReviewController", { method: "POST", path: "/reviews", name: "review_add", action: "add" });
addRoute("ReviewController", { method: "PATCH", path: "/reviews/{id}", name: "review_patch", action: "patch" });
addRoute("ReviewController", { method: "PUT", path: "/reviews/{id}", name: "review_replace", action: "replace" });
addRoute("ReviewController", { method: "DELETE", path: "/reviews/{id}", name: "review_delete", action: "remove" });

// --- WebsiteController ---
addRoute("WebsiteController", { method: "GET", path: "/websites", name: "website_all", action: "all" });
addRoute("WebsiteController", { method: "GET", path: "/websites/{id}", name: "website_id", action: "getId" });
addRoute("WebsiteController", { method: "POST", path: "/websites", name: "website_add", action: "add" });
addRoute("WebsiteController", { method: "PATCH", path: "/websites/{id}", name: "website_patch", action: "patch" });
addRoute("WebsiteController", { method: "PUT", path: "/websites/{id}", name: "website_replace", action: "replace" });
addRoute("WebsiteController", { method: "DELETE", path: "/websites/{id}", name: "website_delete", action: "remove" });
