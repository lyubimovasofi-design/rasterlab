-- Схема базы данных RasterLab (SQLite). Нормализована до 3НФ.
PRAGMA foreign_keys = ON;

-- Справочник ролей
CREATE TABLE IF NOT EXISTS roles (
  id    INTEGER PRIMARY KEY,
  name  TEXT    NOT NULL UNIQUE CHECK (length(name) BETWEEN 2 AND 20)
);

-- Пользователи
CREATE TABLE IF NOT EXISTS users (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  email          TEXT    NOT NULL UNIQUE COLLATE NOCASE,
  username       TEXT    NOT NULL UNIQUE COLLATE NOCASE CHECK (length(username) BETWEEN 3 AND 30),
  password_hash  TEXT    NOT NULL,
  role_id        INTEGER NOT NULL DEFAULT 1 REFERENCES roles(id) ON UPDATE CASCADE,
  is_blocked     INTEGER NOT NULL DEFAULT 0 CHECK (is_blocked IN (0, 1)),
  created_at     TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role_id);

-- Справочник категорий изображений
CREATE TABLE IF NOT EXISTS categories (
  id    INTEGER PRIMARY KEY AUTOINCREMENT,
  name  TEXT    NOT NULL UNIQUE COLLATE NOCASE CHECK (length(name) BETWEEN 2 AND 40)
);

-- Изображения (работы пользователей)
CREATE TABLE IF NOT EXISTS images (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category_id  INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  title        TEXT    NOT NULL CHECK (length(title) BETWEEN 1 AND 100),
  description  TEXT    NOT NULL DEFAULT '' CHECK (length(description) <= 1000),
  width        INTEGER NOT NULL CHECK (width  BETWEEN 1 AND 4096),
  height       INTEGER NOT NULL CHECK (height BETWEEN 1 AND 4096),
  file_name    TEXT    NOT NULL UNIQUE,
  thumb_name   TEXT    NOT NULL UNIQUE,
  file_size    INTEGER NOT NULL CHECK (file_size > 0),
  is_public    INTEGER NOT NULL DEFAULT 0 CHECK (is_public IN (0, 1)),
  created_at   TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at   TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_images_user       ON images(user_id);
CREATE INDEX IF NOT EXISTS idx_images_category   ON images(category_id);
CREATE INDEX IF NOT EXISTS idx_images_public_new ON images(is_public, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_images_title      ON images(title COLLATE NOCASE);

-- Теги (справочник) и связь «многие-ко-многим» с изображениями
CREATE TABLE IF NOT EXISTS tags (
  id    INTEGER PRIMARY KEY AUTOINCREMENT,
  name  TEXT    NOT NULL UNIQUE COLLATE NOCASE CHECK (length(name) BETWEEN 1 AND 30)
);

CREATE TABLE IF NOT EXISTS image_tags (
  image_id  INTEGER NOT NULL REFERENCES images(id) ON DELETE CASCADE,
  tag_id    INTEGER NOT NULL REFERENCES tags(id)   ON DELETE CASCADE,
  PRIMARY KEY (image_id, tag_id)
);
CREATE INDEX IF NOT EXISTS idx_image_tags_tag ON image_tags(tag_id);

-- Отметки «нравится»: связь «многие-ко-многим» пользователей и изображений
CREATE TABLE IF NOT EXISTS likes (
  user_id     INTEGER NOT NULL REFERENCES users(id)  ON DELETE CASCADE,
  image_id    INTEGER NOT NULL REFERENCES images(id) ON DELETE CASCADE,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, image_id)
);
CREATE INDEX IF NOT EXISTS idx_likes_image ON likes(image_id);

-- Справочные данные ролей
INSERT OR IGNORE INTO roles (id, name) VALUES (1, 'user'), (2, 'admin');
