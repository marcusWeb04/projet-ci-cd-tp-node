-- schema.sql — tables métier (sujet § 3.1 + § 3.2)
-- À exécuter une fois pour initialiser la base.

-- users (déjà existant — recréé ici pour référence, à NE PAS ré-exécuter si déjà là)
CREATE TABLE users (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email text NOT NULL UNIQUE CHECK (btrim(email) <> '' AND char_length(email) <= 255),
  password text NOT NULL,
  display_name text NOT NULL CHECK (btrim(display_name) <> '' AND char_length(display_name) <= 100),
  role text NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  avatar_path  text CHECK (char_length(avatar_path) <= 255),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- journeys : carnet de voyage (tags en TEXT CSV)
CREATE TABLE IF NOT EXISTS journeys (
  id SERIAL PRIMARY KEY,
  author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  cover_path TEXT,
  visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'private')),
  tags TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- (supprimez l'index GIN sur tags — plus pertinent pour text[])
CREATE INDEX IF NOT EXISTS idx_journeys_author ON journeys(author_id);
CREATE INDEX IF NOT EXISTS idx_journeys_visibility ON journeys(visibility);
CREATE INDEX IF NOT EXISTS idx_journeys_created_at ON journeys(created_at DESC);

-- steps : étapes d'un carnet
CREATE TABLE IF NOT EXISTS steps (
  id SERIAL PRIMARY KEY,
  journey_id INTEGER NOT NULL REFERENCES journeys(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  photo_path TEXT,
  position INTEGER NOT NULL,
  step_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_steps_journey ON steps(journey_id);
CREATE INDEX IF NOT EXISTS idx_steps_journey_position ON steps(journey_id, position);

-- comments : commentaires sur un carnet (suppression logique via deleted_at)
CREATE TABLE IF NOT EXISTS comments (
  id SERIAL PRIMARY KEY,
  journey_id INTEGER NOT NULL REFERENCES journeys(id) ON DELETE CASCADE,
  author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_comments_journey ON comments(journey_id);
CREATE INDEX IF NOT EXISTS idx_comments_journey_created ON comments(journey_id, created_at);
