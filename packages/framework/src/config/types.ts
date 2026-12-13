import type { ControllerEntry } from "../controllers/loader.ts";
// host : nom d'hote du service d'écoute
// port : pour du service d'écoute
export interface ServerConfig {
  host: string;
  port: number;
}

// user : utilisateur avec lequel se connecter sur la base de donnée
// password : mot de passe de cet utilisateur
// host : nom d'hote du service de base de donnée
// port : port du service de base de donnée
// database : nom de la base de donnée
export interface DatabaseConfig {
  user: string;
  password: string;
  host: string;
  port: number;
  database: string;
}

// secret : secret de signature des jetons
// tokenLifetime : durée de vie des jetons
export interface JwtConfig {
  secret: string|null;
  tokenLifetime: number;
}

// costFactor : cout de hachage des mots de passe
export interface PasswordConfig {
  costFactor: number;
}

// jwt : parametres relatifs aux jetons
// password : parametres relatifs aux mot de passe
export interface AuthConfig {
  jwt: JwtConfig;
  password: PasswordConfig;
}

// enabled : est ce que le CORS est actif ?
// allowedOrigins : origine autorisées à passer, "*" pour toutes
// allowedMethods : methodes http authorisées
// allowedHeaders : en-tete de requete authorisés
// allowCredentials :
export interface CorsConfig {
  enabled: boolean;
  allowedOrigins: string[] | "*";
  allowedMethods: string[];
  allowedHeaders: string[];
  allowCredentials: boolean;
}

// directory : le chemin vers lequel les fichiers sont enregistrés
// maxFileSize : la taille de fichier maxime (en octets)
// allowedMimeTypes : types Mime authorisés
export interface UploadsConfig {
  directory: string;
  maxFileSize: number;
  allowedMimeTypes: string[];
}

// enabled : en-têtes de sécurité ajoutés automatiquement à chaque réponse ?
// headers: en-têtes ajoutés
export interface SecurityHeadersConfig {
  enabled: boolean;
  headers: Readonly<Record<string, string>>;
}

// enabled : limitation des requetes active ?
// maxRequests : nombre de requetes maximum
// windowSeconds : durée durant laquelle ce maximum est bloquant si atteint
export interface RateLimitConfig {
  enabled: boolean;
  maxRequests: number;
  windowSeconds: number;
}

// version : version de l'API
// basePath : chemin de base de l'API
export interface ApiConfig {
  version: string;
  basePath: string;
}

// agregation de tous les parametres definis precedement
export interface FrameworkConfig {
  server: ServerConfig;
  database: DatabaseConfig;
  auth: AuthConfig;
  cors: CorsConfig;
  uploads: UploadsConfig;
  securityHeaders: SecurityHeadersConfig;
  rateLimit: RateLimitConfig;
  api: ApiConfig;
  controllers: ControllerEntry[];   // nouveau
}

// rend les champs optionnels pour permettre une modification de l'utilisateur
// rend les champs optionnels pour permettre une modification de l'utilisateur
export type PartialDeep<T> = T extends (...args: never[]) => unknown
  ? T
  : T extends readonly unknown[]
    ? T
    : T extends object
      ? { [K in keyof T]?: PartialDeep<T[K]> }
      : T;
