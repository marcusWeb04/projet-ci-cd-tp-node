-- PostgreSQL 18

-- Entités

CREATE TABLE articles (
  id   bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL CHECK (btrim(name) <> '' AND char_length(name) <= 100)
);

-- name nullable, comme dans le modèle Author
CREATE TABLE authors (
  id   bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text CHECK (name IS NULL OR (btrim(name) <> '' AND char_length(name) <= 100))
);

-- name nullable, comme dans le modèle Book
CREATE TABLE books (
  id   bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text CHECK (name IS NULL OR (btrim(name) <> '' AND char_length(name) <= 100))
);

CREATE TABLE reviews (
  id   bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  text text NOT NULL CHECK (btrim(text) <> '' AND char_length(text) <= 5000)
);

CREATE TABLE websites (
  id   bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL CHECK (btrim(name) <> '' AND char_length(name) <= 100)
);

-- Tables de liaison (plusieurs-à-plusieurs)
-- La clé primaire composite empêche les doublons, et supprimer
-- un élément supprime ses liens (ON DELETE CASCADE).

CREATE TABLE article_books (
  article_id bigint NOT NULL REFERENCES articles (id) ON DELETE CASCADE,
  book_id    bigint NOT NULL REFERENCES books (id)    ON DELETE CASCADE,
  PRIMARY KEY (article_id, book_id)
);

CREATE TABLE article_websites (
  article_id bigint NOT NULL REFERENCES articles (id) ON DELETE CASCADE,
  website_id bigint NOT NULL REFERENCES websites (id) ON DELETE CASCADE,
  PRIMARY KEY (article_id, website_id)
);

CREATE TABLE author_books (
  author_id bigint NOT NULL REFERENCES authors (id) ON DELETE CASCADE,
  book_id   bigint NOT NULL REFERENCES books (id)   ON DELETE CASCADE,
  PRIMARY KEY (author_id, book_id)
);

CREATE TABLE author_articles (
  author_id  bigint NOT NULL REFERENCES authors (id)  ON DELETE CASCADE,
  article_id bigint NOT NULL REFERENCES articles (id) ON DELETE CASCADE,
  PRIMARY KEY (author_id, article_id)
);

CREATE TABLE author_reviews (
  author_id bigint NOT NULL REFERENCES authors (id) ON DELETE CASCADE,
  review_id bigint NOT NULL REFERENCES reviews (id) ON DELETE CASCADE,
  PRIMARY KEY (author_id, review_id)
);

CREATE TABLE author_websites (
  author_id  bigint NOT NULL REFERENCES authors (id)  ON DELETE CASCADE,
  website_id bigint NOT NULL REFERENCES websites (id) ON DELETE CASCADE,
  PRIMARY KEY (author_id, website_id)
);

CREATE TABLE book_reviews (
  book_id   bigint NOT NULL REFERENCES books (id)   ON DELETE CASCADE,
  review_id bigint NOT NULL REFERENCES reviews (id) ON DELETE CASCADE,
  PRIMARY KEY (book_id, review_id)
);

CREATE TABLE review_websites (
  review_id  bigint NOT NULL REFERENCES reviews (id)  ON DELETE CASCADE,
  website_id bigint NOT NULL REFERENCES websites (id) ON DELETE CASCADE,
  PRIMARY KEY (review_id, website_id)
);

-- Index sur le second côté de chaque clé composite
-- (la clé primaire ne couvre que les recherches par le premier côté)

CREATE INDEX article_books_book_idx       ON article_books (book_id);
CREATE INDEX article_websites_website_idx ON article_websites (website_id);
CREATE INDEX author_books_book_idx        ON author_books (book_id);
CREATE INDEX author_articles_article_idx  ON author_articles (article_id);
CREATE INDEX author_reviews_review_idx    ON author_reviews (review_id);
CREATE INDEX author_websites_website_idx  ON author_websites (website_id);
CREATE INDEX book_reviews_review_idx      ON book_reviews (review_id);
CREATE INDEX review_websites_website_idx  ON review_websites (website_id);