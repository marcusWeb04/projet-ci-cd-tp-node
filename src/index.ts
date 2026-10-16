import http from "node:http";
import closeReasearch from "./Utils/closeResearch.ts";
import { UserController } from "./Controllers/UserController.ts";

const server = http.createServer((request, response) => {
  const userController = new UserController();



  const url:URL = new URL(request.url ?? '/', `http://${request.headers.host ?? 'localhost'}`);

  if(url.pathname === null){
    return (response.writeHead(404,{'message': 'pageNotFound'}));
  }
  
  // const res = closeReasearch( url.pathname);

  if (res === true){

  }

  response.end("Hello, ESGI");
});

server.listen(8000, "0.0.0.0", () => {
  console.log("Server listeining on http://0.0.0.0:8000");
});
