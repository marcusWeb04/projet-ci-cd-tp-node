import { IncomingMessage, ServerResponse } from "node:http";

export default class ReviewController {

  public all(req: IncomingMessage, res: ServerResponse) {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ message: "toutes les critiques ont bien été récupérées" }));
  }

  public getId(req: IncomingMessage, res: ServerResponse, params: { id: string }) {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ message: `la critique ${params.id} a bien été récupérée` }));
  }

  public add(req: IncomingMessage, res: ServerResponse) {
    res.writeHead(202, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ message: "la critique a bien été ajoutée" }));
  }

  public patch(req: IncomingMessage, res: ServerResponse, params: { id: string }) {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ message: `la critique ${params.id} a bien été modifiée` }));
  }

  public replace(req: IncomingMessage, res: ServerResponse, params: { id: string }) {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ message: `la critique ${params.id} a bien été modifiée` }));
  }

  public remove(req: IncomingMessage, res: ServerResponse, params: { id: string }) {
    res.writeHead(204);
    res.end();
  }
}