import { IncomingMessage, ServerResponse } from "node:http";

export default class WebsiteController {

  public all(req: IncomingMessage, res: ServerResponse) {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ message: "tous les sites ont bien été récupérés" }));
  }

  public getId(req: IncomingMessage, res: ServerResponse, params: { id: string }) {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ message: `le site ${params.id} a bien été récupéré` }));
  }

  public add(req: IncomingMessage, res: ServerResponse) {
    res.writeHead(202, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ message: "le site a bien été ajouté" }));
  }

  public patch(req: IncomingMessage, res: ServerResponse, params: { id: string }) {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ message: `le site ${params.id} a bien été modifié` }));
  }

  public replace(req: IncomingMessage, res: ServerResponse, params: { id: string }) {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ message: `le site ${params.id} a bien été modifié` }));
  }

  public remove(req: IncomingMessage, res: ServerResponse, params: { id: string }) {
    res.writeHead(204);
    res.end();
  }
}