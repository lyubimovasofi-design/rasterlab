import { getDb } from '../db/index.js';

const SORTS = {
  new: 'i.created_at DESC, i.id DESC',
  old: 'i.created_at ASC, i.id ASC',
  popular: 'likesCount DESC, i.id DESC',
  title: 'ulower(i.title) ASC',
};

const SELECT_IMAGE = `
  SELECT i.id, i.title, i.description, i.width, i.height, i.file_size AS fileSize,
         i.file_name AS fileName, i.thumb_name AS thumbName,
         i.is_public AS isPublic, i.created_at AS createdAt, i.updated_at AS updatedAt,
         i.user_id AS userId, u.username AS author,
         i.category_id AS categoryId, c.name AS category,
         (SELECT COUNT(*) FROM likes l WHERE l.image_id = i.id) AS likesCount,
         EXISTS (SELECT 1 FROM likes l WHERE l.image_id = i.id AND l.user_id = ?) AS likedByMe,
         (SELECT group_concat(t.name, ',') FROM image_tags it JOIN tags t ON t.id = it.tag_id
            WHERE it.image_id = i.id) AS tagList
  FROM images i
  JOIN users u ON u.id = i.user_id
  LEFT JOIN categories c ON c.id = i.category_id`;

function normalize(row) {
  if (!row) return null;
  const { tagList, ...rest } = row;
  return {
    ...rest,
    isPublic: Boolean(row.isPublic),
    likedByMe: Boolean(row.likedByMe),
    tags: tagList ? tagList.split(',').sort() : [],
  };
}

export const imageRepository = {
  findById(id, viewerId = 0) {
    return normalize(getDb().prepare(`${SELECT_IMAGE} WHERE i.id = ?`).get(viewerId, id));
  },

  /**
   * Поиск изображений с фильтрацией, сортировкой и пагинацией.
   * ownerId — показать работы конкретного пользователя (включая приватные),
   * иначе показываются только публичные.
   */
  search({ search = '', categoryId, tag, sort = 'new', page = 1, limit = 12, ownerId, viewerId = 0 }) {
    const db = getDb();
    const where = [];
    const params = [];

    if (ownerId) {
      where.push('i.user_id = ?');
      params.push(ownerId);
    } else {
      where.push('i.is_public = 1');
    }
    if (search) {
      where.push('(ulower(i.title) LIKE ? OR ulower(i.description) LIKE ? OR ulower(u.username) LIKE ?)');
      const like = `%${search.toLowerCase()}%`;
      params.push(like, like, like);
    }
    if (categoryId) {
      where.push('i.category_id = ?');
      params.push(categoryId);
    }
    if (tag) {
      where.push('EXISTS (SELECT 1 FROM image_tags it JOIN tags t ON t.id = it.tag_id WHERE it.image_id = i.id AND t.name = ?)');
      params.push(tag);
    }

    const whereSql = `WHERE ${where.join(' AND ')}`;
    const orderSql = SORTS[sort] || SORTS.new;

    const total = db
      .prepare(`SELECT COUNT(*) AS c FROM images i JOIN users u ON u.id = i.user_id ${whereSql}`)
      .get(...params).c;

    const items = db
      .prepare(`${SELECT_IMAGE} ${whereSql} ORDER BY ${orderSql} LIMIT ? OFFSET ?`)
      .all(viewerId, ...params, limit, (page - 1) * limit)
      .map(normalize);

    return { items, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) };
  },

  insert(db, data) {
    const r = db
      .prepare(
        `INSERT INTO images (user_id, category_id, title, description, width, height,
                             file_name, thumb_name, file_size, is_public)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        data.userId, data.categoryId ?? null, data.title, data.description ?? '',
        data.width, data.height, data.fileName, data.thumbName, data.fileSize,
        data.isPublic ? 1 : 0,
      );
    return Number(r.lastInsertRowid);
  },

  /** Частичное обновление: меняются только переданные поля. */
  update(db, id, data) {
    const map = {
      title: 'title', description: 'description', categoryId: 'category_id',
      isPublic: 'is_public', width: 'width', height: 'height',
      fileName: 'file_name', thumbName: 'thumb_name', fileSize: 'file_size',
    };
    const sets = [];
    const params = [];
    for (const [key, column] of Object.entries(map)) {
      if (data[key] !== undefined) {
        sets.push(`${column} = ?`);
        params.push(key === 'isPublic' ? (data[key] ? 1 : 0) : data[key]);
      }
    }
    sets.push("updated_at = datetime('now')");
    db.prepare(`UPDATE images SET ${sets.join(', ')} WHERE id = ?`).run(...params, id);
  },

  delete(id) {
    return getDb().prepare('DELETE FROM images WHERE id = ?').run(id).changes > 0;
  },

  /** Имена файлов всех изображений пользователя (для удаления с диска). */
  filesOfUser(userId) {
    return getDb().prepare('SELECT file_name AS fileName, thumb_name AS thumbName FROM images WHERE user_id = ?').all(userId);
  },

  like(userId, imageId) {
    getDb().prepare('INSERT OR IGNORE INTO likes (user_id, image_id) VALUES (?, ?)').run(userId, imageId);
  },

  unlike(userId, imageId) {
    getDb().prepare('DELETE FROM likes WHERE user_id = ? AND image_id = ?').run(userId, imageId);
  },

  stats() {
    const db = getDb();
    const one = (sql) => db.prepare(sql).get().c;
    return {
      users: one('SELECT COUNT(*) AS c FROM users'),
      blockedUsers: one('SELECT COUNT(*) AS c FROM users WHERE is_blocked = 1'),
      images: one('SELECT COUNT(*) AS c FROM images'),
      publicImages: one('SELECT COUNT(*) AS c FROM images WHERE is_public = 1'),
      likes: one('SELECT COUNT(*) AS c FROM likes'),
      categories: one('SELECT COUNT(*) AS c FROM categories'),
      tags: one('SELECT COUNT(*) AS c FROM tags'),
      storageBytes: db.prepare('SELECT COALESCE(SUM(file_size), 0) AS c FROM images').get().c,
      imagesPerDay: db
        .prepare(
          `SELECT date(created_at) AS day, COUNT(*) AS count FROM images
           WHERE created_at >= date('now', '-13 days')
           GROUP BY day ORDER BY day`,
        )
        .all(),
    };
  },
};
