import { getDb } from '../db/index.js';

export const tagRepository = {
  /** Популярные теги (по числу публичных изображений). */
  listPopular(limit = 30) {
    return getDb()
      .prepare(
        `SELECT t.id, t.name, COUNT(i.id) AS imagesCount
         FROM tags t
         JOIN image_tags it ON it.tag_id = t.id
         JOIN images i ON i.id = it.image_id AND i.is_public = 1
         GROUP BY t.id
         ORDER BY imagesCount DESC, t.name
         LIMIT ?`,
      )
      .all(limit);
  },

  /** Заменяет набор тегов изображения. Вызывается внутри транзакции. */
  setImageTags(db, imageId, names) {
    db.prepare('DELETE FROM image_tags WHERE image_id = ?').run(imageId);
    const insertTag = db.prepare('INSERT OR IGNORE INTO tags (name) VALUES (?)');
    const getTag = db.prepare('SELECT id FROM tags WHERE name = ?');
    const link = db.prepare('INSERT OR IGNORE INTO image_tags (image_id, tag_id) VALUES (?, ?)');
    for (const name of names) {
      insertTag.run(name);
      link.run(imageId, getTag.get(name).id);
    }
  },

  /** Удаляет теги, не привязанные ни к одному изображению. */
  deleteOrphans() {
    getDb().exec('DELETE FROM tags WHERE id NOT IN (SELECT DISTINCT tag_id FROM image_tags)');
  },
};
