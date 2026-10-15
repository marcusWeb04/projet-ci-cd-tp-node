import http from "node:http";
import { routePublic } from "./Router/router.ts";
import { UserController } from "./Controllers/UserController.ts";

const server = http.createServer((request, response) => {
  const userController = new UserController();

  const route = [
    {
      route : "/users",
      controller: userController.getAll
    },
    {
      route: "/",
      controller: userController.getOne
    },
  ];

  const url:URL = new URL(request.url ?? '/', `http://${request.headers.host ?? 'localhost'}`);

  if(url.pathname === null){
    return (response.writeHead(404,{'message': 'pageNotFound'}));
  }
  
  const res = routePublic(url.pathname,route);

  if (res === true){

  }

  response.end("Hello, ESGI");
});

server.listen(8000, "0.0.0.0", () => {
  console.log("Server listeining on http://0.0.0.0:8000");
});
