// src/Utils/route.ts
export const registry: Record<string, any[]> = {};

let pending: any[] = [];

export function Route(method: string, path: string, name?: string) {
  return function (value: Function, context: ClassMethodDecoratorContext) {
    pending.push({
      method,
      path,
      name,
      action: String(context.name),
    });
  };
}

export function Controller() {
  return function (value: Function, context: ClassDecoratorContext) {
    registry[String(context.name)] = pending;   // context.name = "ExempleController"
    pending = [];                                // on repart à zéro pour la classe suivante
  };
}