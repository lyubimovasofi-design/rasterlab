import { getDb } from '../db/index.js';

// Репозиторий пользователей: весь SQL, относящийся к таблице users.
// Все запросы параметризованы — защита от SQL-инъекций.

const SELECT_USER = `
  SELECT u.id, u.email, u.username, u.password_hash AS passwordHash,
         r.name AS role, u.is_blocked AS isBlocked, u.created_at AS createdAt
  FROM users u JOIN roles r ON r.id = u.role_id`;

function normalize(row) {
  if (!row) return null;
  return { ...row, isBlocked: Boolean(row.isBlocked) };
}

export const userRepository = {
  findById(id) {
    return normalize(getDb().prepare(`${SELECT_USER} WHERE u.id = ?`).get(id));
  },

  findByEmail(email) {
    return normalize(getDb().prepare(`${SELECT_USER} WHERE u.email = ?`).get(email));
  },

  findByUsername(username) {
    return normalize(getDb().prepare(`${SELECT_USER} WHERE ulower(u.username) = ulower(?)`).get(username));
  },

  create({ email, username, passwordHash, role = 'user' }) {
    const result = getDb()
      .prepare(
        `INSERT INTO users (email, username, password_hash, role_id)
         VALUES (?, ?, ?, (SELECT id FROM roles WHERE name = ?))`,
      )
      .run(email, username, passwordHash, role);
    return this.findById(Number(result.lastInsertRowid));
  },

  /** Список пользователей для админ-панели с поиском и пагинацией. */
  list({ search = '', page = 1, limit = 20 }) {
    const db = getDb();
    const like = `%${search.toLowerCase()}%`;
    const where = 'WHERE ulower(u.email) LIKE ? OR ulower(u.username) LIKE ?';
    const total = db
      .prepare(`SELECT COUNT(*) AS c FROM users u ${where}`)
      .get(like, like).c;
    const items = db
      .prepare(
        `SELECT u.id, u.email, u.username, r.name AS role, u.is_blocked AS isBlocked,
                u.created_at AS createdAt,
                (SELECT COUNT(*) FROM images i WHERE i.user_id = u.id) AS imagesCount
         FROM users u JOIN roles r ON r.id = u.role_id
         ${where}
         ORDER BY u.id
         LIMIT ? OFFSET ?`,
      )
      .all(like, like, limit, (page - 1) * limit)
      .map(normalize);
    return { items, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) };
  },

  update(id, { role, isBlocked }) {
    const db = getDb();
    if (role !== undefined) {
      db.prepare('UPDATE users SET role_id = (SELECT id FROM roles WHERE name = ?) WHERE id = ?').run(role, id);
    }
    if (isBlocked !== undefined) {
      db.prepare('UPDATE users SET is_blocked = ? WHERE id = ?').run(isBlocked ? 1 : 0, id);
    }
    return this.findById(id);
  },

  delete(id) {
    return getDb().prepare('DELETE FROM users WHERE id = ?').run(id).changes > 0;
  },

  countAdmins() {
    return getDb()
      .prepare(`SELECT COUNT(*) AS c FROM users u JOIN roles r ON r.id = u.role_id WHERE r.name = 'admin' AND u.is_blocked = 0`)
      .get().c;
  },
};
