// Associe le nom de chaque contrôleur à ses routes
export const registry: Record<string, any[]> = {};

// Routes en attente, collectées avant que la classe soit décorée (le @)
let pending: any[] = [];

// Décorateur de méthode : enregistre une route dans "pending"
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

// Décorateur de classe : range les routes collectées dans le registre
export function Controller() {
  return function (value: Function, context: ClassDecoratorContext) {
    registry[String(context.name)] = pending;
    pending = [];
  };
}