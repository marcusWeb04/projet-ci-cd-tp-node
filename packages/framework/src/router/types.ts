export type RouteMatch = {
  controller: string;
  action: string;
  params: Record<string, string>;
};

export type Router = (url: URL, method: string) => RouteMatch | null;
