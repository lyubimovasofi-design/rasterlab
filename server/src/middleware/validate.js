import { HttpError } from '../utils/httpError.js';

/**
 * Валидирует req[source] по zod-схеме и кладёт результат в req.valid[source].
 * В Express 5 req.query — геттер, поэтому валидированные данные храним отдельно.
 */
export const validate = (schema, source = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[source] ?? {});
  if (!result.success) {
    const details = result.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
    return next(HttpError.badRequest(details[0]?.message || 'Ошибка валидации', details));
  }
  req.valid = { ...(req.valid || {}), [source]: result.data };
  next();
};
