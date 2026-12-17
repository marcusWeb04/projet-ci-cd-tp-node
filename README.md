## CI/CD

### Chaîne complète

```
Code modifié → Tests → Image Docker → Registry (GHCR) → Déploiement SSH → Application accessible
```

| Workflow | Déclencheur | Rôle |
|---|---|---|
| `ci.yml` | push sur `main`, pull request | typecheck, build, tests, build de l'image. Un échec bloque la suite. |
| `release.yml` | tag `vX.Y.Z` | tests, publication de l'image versionnée sur GHCR, déploiement par SSH. |
| `rollback.yml` | manuel | redéploie une version précédente. |

### Prérequis

**Serveur** : Docker et `curl` installés, un utilisateur `deploy` dans le groupe
`docker` avec une clé SSH autorisée, le port 80 ouvert.

**Variables** (Settings > Secrets and variables > Actions > Variables) :

| Variable | Contenu |
|---|---|
| `MASTER_HOST` | adresse du serveur |
| `APP_URL` | URL publique de l'application (ex. `http://1.2.3.4`) |

**Secrets** :

| Secret | Contenu |
|---|---|
| `SSH_PRIVATE_KEY` | clé privée de l'utilisateur `deploy` |
| `SSH_KNOWN_HOSTS` | résultat de `ssh-keyscan <MASTER_HOST>` |
| `ENV_FILE_CONTENT` | contenu du fichier `.env` de l'application (DATABASE_URL, JWT_SECRET…) |

Aucun identifiant n'est dans le dépôt : le `.env` est écrit sur le serveur
(`~/ohrapif.env`, droits 600) au moment du déploiement.

### Publier une version

```bash
git tag v1.0.0
git push origin v1.0.0
```

### Retour arrière

- **Automatique** : si l'application ne répond pas sur `/health` après le
  déploiement, le serveur remet la version précédente et le workflow échoue.
- **Manuel** : Actions > **Rollback** > Run workflow > saisir le tag (ex. `v0.9.0`).

### Application déployée

Adresse : _à compléter_ — route de santé : `/health`.