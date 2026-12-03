// retourne une erreur de configuration au démarage du serveur si besoin
export class ConfigError extends Error {
  public readonly path: string;

  constructor(path: string, message: string) {
    super(`[config] ${path}: ${message}`);
    this.name = "ConfigError";
    this.path = path;
  }
}
