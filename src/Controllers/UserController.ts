import { Context } from "../types.ts";

export class UserController{
    public getAll = ({response}: Context): void => 
    {
        response.writeHead(200, { "Content-Type": "application/json" });
        response.end(JSON.stringify({ message: "liste des users" }));
    }

    public getOne = ({ response, params }: Context): void => {
        response.writeHead(200, { "Content-Type": "application/json" });
        response.end(JSON.stringify({ id: params.id }));
    };
}