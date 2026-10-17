import http from "node:http";
import router from "./Utils/router.ts";

const server = http.createServer((request, response) => {
  const url = new URL(request.url ?? "/", `http://${request.headers.host ?? "localhost"}`);
  const method = request.method ?? "GET";

  const match = router(url, method);

  if (!match) {
    response.writeHead(404, { "Content-Type": "application/json" });
    return response.end(JSON.stringify({ error: "Route introuvable" }));
  }

  response.writeHead(200, { "Content-Type": "application/json" });
  response.end(JSON.stringify(match));
});

server.listen(8000, "0.0.0.0", () => {
  console.log("Server listening on http://localhost:8000");
});
