# NodeJS - Final Project

## Routes

Pour gérer la création des routes, il faut respecter deux étapes.

### 1. Créer le fichier `routes.json`

Créer le fichier `routes.json` dans le dossier `var/cache`, en utilisant le chemin suivant :

```text
./var/cache/routes.json
```

### 2. Définir les routes

Les routes doivent être définies dans le fichier `routes.json` en respectant la structure suivante :

```json
{
  "ExempleController": [
    {
      "method": "GET",
      "path": "/exemple",
      "name": "exemple_index",
      "action": "index",
      "file": "ExempleController"
    },
    {
      "method": "POST",
      "path": "/exemple",
      "name": "exemple_add",
      "action": "add",
      "file": "ExempleController"
    },
    {
      "method": "PATCH",
      "path": "/exemple/:id",
      "name": "exemple_patch",
      "action": "patch",
      "file": "ExempleController"
    },
    {
      "method": "PUT",
      "path": "/exemple/:id",
      "name": "exemple_replace",
      "action": "replace",
      "file": "ExempleController"
    },
    {
      "method": "DELETE",
      "path": "/exemple/:id",
      "name": "exemple_delete",
      "action": "remove",
      "file": "ExempleController"
    }
  ]
}
```

Chaque route est définie par les propriétés suivantes :

* `method` : la méthode HTTP utilisée (`GET`, `POST`, `PATCH`, `PUT` ou `DELETE`).
* `path` : le chemin de la route. Le paramètre `:id` permet de récupérer un identifiant dans l'URL.
* `name` : le nom unique de la route.
* `action` : la méthode du contrôleur exécutée lorsque la route est appelée.
* `file` : le nom du fichier du contrôleur associé à la route.


## Database

### Current state
The test for database aren't finished, the connection to the database can still be tested, but return type are a mess

### Environement
To run a test with env var, you have to :
1. Create an `.env` based on the `.env.example` one
2. Fill it with your environement variables
3. Run `tsx` with the flag `--env-file=` pointing on your .env file (e.g: `npx tsx --env-file=.env src/server.ts`)
