import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { userRepository } from '../repositories/userRepository.js';
import { HttpError } from '../utils/httpError.js';

/** Публичное представление пользователя (без хеша пароля). */
export function toPublicUser(user) {
  if (!user) return null;
  const { passwordHash, ...rest } = user;
  return rest;
}

export const authService = {
  async register({ email, username, password }) {
    if (userRepository.findByEmail(email)) throw HttpError.conflict('Пользователь с таким e-mail уже существует');
    if (userRepository.findByUsername(username)) throw HttpError.conflict('Это имя пользователя занято');
    const passwordHash = await bcrypt.hash(password, config.bcryptRounds);
    const user = userRepository.create({ email, username, passwordHash });
    return { user: toPublicUser(user), token: this.issueToken(user) };
  },

  async login({ email, password }) {
    const user = userRepository.findByEmail(email);
    // Одинаковое сообщение для «нет пользователя» и «неверный пароль» — не раскрываем, какие e-mail зарегистрированы
    const ok = user && (await bcrypt.compare(password, user.passwordHash));
    if (!ok) throw HttpError.unauthorized('Неверный e-mail или пароль');
    if (user.isBlocked) throw HttpError.forbidden('Учётная запись заблокирована администратором');
    return { user: toPublicUser(user), token: this.issueToken(user) };
  },

  issueToken(user) {
    return jwt.sign({ sub: String(user.id), role: user.role }, config.jwtSecret, {
      expiresIn: config.jwtExpiresIn,
    });
  },

  /**
   * Проверяет подпись токена и актуальное состояние пользователя в БД:
   * удалённый или заблокированный пользователь теряет доступ сразу,
   * а смена роли применяется без перевыпуска токена.
   */
  verifyToken(token) {
    const payload = jwt.verify(token, config.jwtSecret);
    const user = userRepository.findById(Number(payload.sub));
    if (!user) throw HttpError.unauthorized('Пользователь не найден');
    if (user.isBlocked) throw HttpError.forbidden('Учётная запись заблокирована администратором');
    return toPublicUser(user);
  },
};
