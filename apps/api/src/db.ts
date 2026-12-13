// db.ts — la connexion de l'application à la base, via l'ORM du framework.
// Les contrôleurs l'importent : import { db } from "../db.ts"; db.getRepository(User).find()
// Seul config.ts lit les variables d'environnement ; ici on ne fait que recevoir appConfig.
import { DataSource, buildConnectionString } from "@ohrapif/framework";
import { appConfig } from "./config.ts";

// ponytail: le pool n'est pas fermé à l'arrêt (le kernel n'est pas touché) ; le processus qui s'arrête libère les connexions
export const db = new DataSource({ connectionString: buildConnectionString(appConfig.database) });
