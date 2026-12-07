import type { DatabaseConfig } from "./types.ts";

// transforme les valeurs manuelles en chaine de connexion pour la base de donnée
export function buildConnectionString(database: DatabaseConfig, driver = "postgres"): string {
  const credentials = database.password
    ? `${encodeURIComponent(database.user)}:${encodeURIComponent(database.password)}`
    : encodeURIComponent(database.user);
  return `${driver}://${credentials}@${database.host}:${database.port}/${database.database}`;
}
