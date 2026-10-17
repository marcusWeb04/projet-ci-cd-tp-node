import { Route, Controller } from "../Utils/route.ts";

// @Controller : enregistre cette classe comme contrôleur et range toutes ses routes dans le registre
@Controller()
export class ExempleController {

  // @Route : déclare qu'une requête HTTP (méthode + chemin + nom)  doit être traitée par la méthode juste en dessous
  @Route('GET', '/exemple', 'exemple_index')
  async index() {
    return { message: 'ok' };
  }

  @Route('GET', '/exemple/all', 'exemple_all')
  async all() {
    return { message: 'tous les éléments ont bien été récupérés' };
  }

  @Route('GET', '/exemple/:id', 'exemple_id')
  async getId(params: { id: string }) {
    return { message: `l'élément ${params.id} a bien été récupéré` };
  }

  @Route('POST', '/exemple', 'exemple_add')
  async add() {
    return { message: "l'élément a bien été ajouté" };
  }

  @Route('PATCH', '/exemple/:id', 'exemple_patch')
  async patch(params: { id: string }) {
    return { message: `l'élément ${params.id} a bien été modifié` };
  }

  @Route('PUT', '/exemple/:id', 'exemple_replace')
  async replace(params: { id: string }) {
    return { message: `l'élément ${params.id} a bien été modifié` };
  }

  @Route('DELETE', '/exemple/:id', 'exemple_delete')
  async remove(params: { id: string }) {
    return { message: `l'élément ${params.id} a bien été supprimé` };
  }
}