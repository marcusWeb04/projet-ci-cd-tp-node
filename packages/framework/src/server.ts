import http from "node:http";
import router from "./router/router.ts";
import { testConnection } from "./database/connection.ts";

// Test database connection
const isDbValid = await testConnection();

// If database connection don't work, notice the user and block future code
if (isDbValid == false) {
  console.log("Env var not working, please add them / change them");
} else {
  const server = http.createServer(async(request, response) => {
    const url = new URL(request.url ?? "/", `http://${request.headers.host ?? "localhost"}`);
    const method = request.method ?? "GET";

    const match = router(url, method);

    if (!match) {
      response.writeHead(404, { "Content-Type": "application/json" });
      return response.end(JSON.stringify({ error: "Route introuvable" }));
    }

    try{
      //on charge le fichier
      const module = await import(`./Controllers/${match.controller}.js`);

      // On récupère la classe par défaut
      const controller = module.default;

      // on crée l'instance de classe
      const instance = new controller();

      // nom de la méthode
      const handler = instance[match.action];

      if (typeof handler !== "function") {
        response.writeHead(500, { "Content-Type": "application/json" });
        return response.end(
          JSON.stringify(
          { error: `Action "${match.action}" introuvable`,
          type: typeof handler,
          })
        );
      }

      // on éxécute notre méthode
      await handler.call(instance, request,response,match.params);
    } catch (error) {
      console.error(error);
      if (!response.headersSent) {
        response.writeHead(500, { "Content-Type": "application/json" });
      }
      response.end(JSON.stringify({ error: "Erreur serveur" }));
    }
  });

  const port = Number(process.env.PORT ?? 9000);

  server.listen(port, "0.0.0.0", () => {
    console.log(`Server listening on http://localhost:${port}`);
  });
}
