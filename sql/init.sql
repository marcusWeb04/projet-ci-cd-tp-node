-- init.sql — exécuté par Postgres au PREMIER démarrage du conteneur (base vide),
-- via le volume ./sql:/docker-entrypoint-initdb.d du docker-compose.yaml.
-- Base déjà existante : docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < sql/init.sql

-- Doit correspondre à l'entité apps/api/src/models/User.ts
CREATE TABLE IF NOT EXISTS users (
  id           SERIAL PRIMARY KEY,
  email        TEXT NOT NULL UNIQUE,
  password     TEXT NOT NULL,            -- haché (bcrypt), jamais en clair
  display_name TEXT NOT NULL,
  role         TEXT NOT NULL DEFAULT 'user',
  avatar_path  TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
