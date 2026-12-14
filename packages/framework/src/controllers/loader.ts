// packages/framework/src/controllers/loader.ts
export type Controller = object;
export type ControllerConstructor = new () => Controller;

export type ControllerEntry = {
  name: string;
  load: () => Promise<{ default: ControllerConstructor }>;
};

export type ControllerLoader = (name: string) => Promise<ControllerConstructor>;

export function createControllerLoader(entries: ControllerEntry[]): ControllerLoader {
  // Liste blanche indexée par nom
  const byName = new Map(entries.map((e) => [e.name, e.load]));
  const cache = new Map<string, ControllerConstructor>();

  return async function loadController(name) {
    const cached = cache.get(name);
    if (cached) return cached;

    const load = byName.get(name);
    if (!load) throw new Error(`Unknown controller: ${name}`);

    const mod = await load();
    cache.set(name, mod.default);
    return mod.default;
  };
}