import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { validate } from '../middleware/validate.js';
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth.js';
import { authController } from '../controllers/authController.js';
import { imageController } from '../controllers/imageController.js';
import { categoryController } from '../controllers/categoryController.js';
import { adminController } from '../controllers/adminController.js';
import { config } from '../config.js';
import * as s from '../validators/schemas.js';

export const router = Router();

// Ограничение частоты попыток входа/регистрации (защита от перебора паролей)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: config.env === 'test' ? 1000 : 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Слишком много попыток. Повторите позже.' },
});

const id = validate(s.idParamSchema, 'params');

// --- Аутентификация ---
router.post('/auth/register', authLimiter, validate(s.registerSchema), authController.register);
router.post('/auth/login', authLimiter, validate(s.loginSchema), authController.login);
router.get('/auth/me', requireAuth, authController.me);

// --- Справочники ---
router.get('/categories', categoryController.list);
router.post('/categories', requireAuth, requireRole('admin'), validate(s.categorySchema), categoryController.create);
router.put('/categories/:id', requireAuth, requireRole('admin'), id, validate(s.categorySchema), categoryController.update);
router.delete('/categories/:id', requireAuth, requireRole('admin'), id, categoryController.remove);
router.get('/tags', categoryController.tags);

// --- Изображения ---
router.get('/images', optionalAuth, validate(s.imageQuerySchema, 'query'), imageController.list);
router.get('/images/mine', requireAuth, validate(s.imageQuerySchema, 'query'), imageController.mine);
router.get('/images/:id', optionalAuth, id, imageController.get);
router.get('/images/:id/file', optionalAuth, id, imageController.file('file'));
router.get('/images/:id/thumb', optionalAuth, id, imageController.file('thumb'));
router.post('/images', requireAuth, validate(s.createImageSchema), imageController.create);
router.put('/images/:id', requireAuth, id, validate(s.updateImageSchema), imageController.update);
router.delete('/images/:id', requireAuth, id, imageController.remove);
router.post('/images/:id/like', requireAuth, id, imageController.like);
router.delete('/images/:id/like', requireAuth, id, imageController.unlike);

// --- Администрирование ---
const admin = [requireAuth, requireRole('admin')];
router.get('/admin/stats', ...admin, adminController.stats);
router.get('/admin/users', ...admin, validate(s.adminUserQuerySchema, 'query'), adminController.listUsers);
router.patch('/admin/users/:id', ...admin, id, validate(s.adminUserUpdateSchema), adminController.updateUser);
router.delete('/admin/users/:id', ...admin, id, adminController.deleteUser);
