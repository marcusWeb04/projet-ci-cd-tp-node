// Utils/route.ts
export interface RouteDef {
  method: string;
  path: string;
  name?: string;
  class?: string;
  action: string;
  handler: Function;
}

export const registry: RouteDef[] = [];

export function Route(method: string, path: string, name?: string) {
  return function (value: Function, context: ClassMethodDecoratorContext) {
    registry.push({
      method,
      path,
      name,
      action: String(context.name),  
      handler: value,
    });
  };
}