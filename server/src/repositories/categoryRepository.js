import { getDb } from '../db/index.js';

export const categoryRepository = {
  list() {
    return getDb()
      .prepare(
        `SELECT c.id, c.name,
                (SELECT COUNT(*) FROM images i WHERE i.category_id = c.id AND i.is_public = 1) AS imagesCount
         FROM categories c ORDER BY c.name`,
      )
      .all();
  },

  findById(id) {
    return getDb().prepare('SELECT id, name FROM categories WHERE id = ?').get(id) || null;
  },

  findByName(name) {
    return getDb().prepare('SELECT id, name FROM categories WHERE ulower(name) = ulower(?)').get(name) || null;
  },

  create(name) {
    const r = getDb().prepare('INSERT INTO categories (name) VALUES (?)').run(name);
    return this.findById(Number(r.lastInsertRowid));
  },

  update(id, name) {
    getDb().prepare('UPDATE categories SET name = ? WHERE id = ?').run(name, id);
    return this.findById(id);
  },

  delete(id) {
    return getDb().prepare('DELETE FROM categories WHERE id = ?').run(id).changes > 0;
  },
};
