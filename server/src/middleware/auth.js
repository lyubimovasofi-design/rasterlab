import { HttpError } from '../utils/httpError.js';
import { authService } from '../services/authService.js';

function extractToken(req) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  return scheme === 'Bearer' && token ? token : null;
}

/** Если токен передан и валиден — заполняет req.user, иначе продолжает как гость. */
export function optionalAuth(req, _res, next) {
  const token = extractToken(req);
  if (token) {
    try {
      req.user = authService.verifyToken(token);
    } catch {
      req.user = null;
    }
  }
  next();
}

/** Пропускает только авторизованных (и не заблокированных) пользователей. */
export function requireAuth(req, _res, next) {
  const token = extractToken(req);
  if (!token) return next(HttpError.unauthorized());
  try {
    req.user = authService.verifyToken(token);
    next();
  } catch (err) {
    next(err instanceof HttpError ? err : HttpError.unauthorized('Недействительный или просроченный токен'));
  }
}

/** Проверка роли. Использовать после requireAuth. */
export const requireRole = (...roles) => (req, _res, next) => {
  if (!req.user || !roles.includes(req.user.role)) return next(HttpError.forbidden());
  next();
};
