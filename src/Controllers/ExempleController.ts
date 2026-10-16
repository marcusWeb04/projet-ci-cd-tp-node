import { Route } from "../Utils/route.ts"

export class ExempleController {
    @Route('GET', '/exemple', 'exemple_index')
    async index() {
        return { message: 'ok' };
    }
}