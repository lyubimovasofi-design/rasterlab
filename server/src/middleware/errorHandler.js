import { HttpError } from '../utils/httpError.js';
import { config } from '../config.js';

export function notFoundHandler(req, _res, next) {
  next(HttpError.notFound(`Маршрут ${req.method} ${req.originalUrl} не найден`));
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  // Слишком большое тело запроса / битый JSON от express.json()
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Слишком большой файл' });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Некорректный JSON' });
  }
  // Нарушение ограничений БД (UNIQUE, CHECK, FOREIGN KEY)
  if (err.code === 'ERR_SQLITE_ERROR' && /constraint/i.test(err.message)) {
    return res.status(409).json({ error: 'Нарушение ограничений данных' });
  }
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, details: err.details });
  }
  if (config.env !== 'test') console.error(err);
  res.status(500).json({ error: 'Внутренняя ошибка сервера' });
}
