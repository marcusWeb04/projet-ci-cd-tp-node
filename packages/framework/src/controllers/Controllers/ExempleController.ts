import { IncomingMessage,ServerResponse } from "node:http";

export default class ExempleController {

  public ping(req: IncomingMessage, res: ServerResponse): void {
    res.writeHead(200, { "Content-Type": "text/plain" });
    res.end("Pong");
  }

  public index(req: IncomingMessage, res: ServerResponse): void {
    res.writeHead(200, { "Content-Type": "text/plain" });
    res.end(JSON.stringify({
      status: "ok",
      date: new Date().toISOString()
    }));
  }

  public all(req: IncomingMessage, res: ServerResponse) {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ message: 'tous les éléments ont bien été récupérés' }));
  }

  public getId(req: IncomingMessage, res: ServerResponse, params: { id: string }) {
    res.writeHead(200, { "Content-Type": "text/plain" });
    res.end(JSON.stringify({ message: `l'élément ${params.id} a bien été récupéré` }));
  }

  public add(req: IncomingMessage, res: ServerResponse) {
    res.writeHead(202, { "Content-Type": "text/plain" });
    res.end(JSON.stringify( { message: "l'élément a bien été ajouté" }));
  }

  public patch(req: IncomingMessage, res: ServerResponse, params: { id: string }) {
    return { message: `l'élément ${params.id} a bien été modifié` };
  }

  public replace(req: IncomingMessage, res: ServerResponse, params: { id: string }) {
    return { message: `l'élément ${params.id} a bien été modifié` };
  }

  public remove(req: IncomingMessage, res: ServerResponse, params: { id: string }) {
    res.writeHead(204);
    return { message: `l'élément ${params.id} a bien été supprimé` };
  }
}
