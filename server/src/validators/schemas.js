import { z } from 'zod';

// Схемы валидации входных данных (zod). Невалидные данные отклоняются с кодом 400.

const trimmed = (min, max, field) =>
  z.string({ error: `Поле «${field}» обязательно` })
    .trim()
    .min(min, `Поле «${field}»: минимум ${min} симв.`)
    .max(max, `Поле «${field}»: максимум ${max} симв.`);

export const registerSchema = z.object({
  email: z.string().trim().toLowerCase().email('Некорректный e-mail').max(100),
  username: trimmed(3, 30, 'Имя пользователя').regex(/^[a-zA-Z0-9_\-а-яА-ЯёЁ]+$/, 'Имя может содержать буквы, цифры, «_» и «-»'),
  password: z.string().min(6, 'Пароль: минимум 6 символов').max(72, 'Пароль: максимум 72 символа'),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Некорректный e-mail'),
  password: z.string().min(1, 'Введите пароль'),
});

const tagsSchema = z
  .array(z.string().trim().toLowerCase().min(1).max(30).regex(/^[^,]+$/, 'Тег не может содержать запятую'))
  .max(10, 'Не более 10 тегов')
  .transform((tags) => [...new Set(tags)]);

// data:image/png;base64,....
const pngDataUrl = z.string().regex(/^data:image\/png;base64,[A-Za-z0-9+/=]+$/, 'Ожидается изображение PNG в формате data URL');

const imageMeta = {
  title: trimmed(1, 100, 'Название'),
  description: z.string().trim().max(1000).default(''),
  categoryId: z.coerce.number().int().positive().nullable().optional(),
  tags: tagsSchema.default([]),
  isPublic: z.boolean().default(false),
};

export const createImageSchema = z.object({
  ...imageMeta,
  imageData: pngDataUrl,
  thumbData: pngDataUrl,
});

export const updateImageSchema = z
  .object({
    title: imageMeta.title.optional(),
    description: z.string().trim().max(1000).optional(),
    categoryId: imageMeta.categoryId,
    tags: tagsSchema.optional(),
    isPublic: z.boolean().optional(),
    imageData: pngDataUrl.optional(),
    thumbData: pngDataUrl.optional(),
  })
  .refine((d) => Boolean(d.imageData) === Boolean(d.thumbData), {
    message: 'imageData и thumbData передаются вместе',
  });

export const imageQuerySchema = z.object({
  search: z.string().trim().max(100).default(''),
  categoryId: z.coerce.number().int().positive().optional(),
  tag: z.string().trim().toLowerCase().max(30).optional(),
  sort: z.enum(['new', 'old', 'popular', 'title']).default('new'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

export const categorySchema = z.object({ name: trimmed(2, 40, 'Название категории') });

export const adminUserQuerySchema = z.object({
  search: z.string().trim().max(100).default(''),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const adminUserUpdateSchema = z
  .object({
    role: z.enum(['user', 'admin']).optional(),
    isBlocked: z.boolean().optional(),
  })
  .refine((d) => d.role !== undefined || d.isBlocked !== undefined, { message: 'Нет полей для изменения' });

export const idParamSchema = z.object({ id: z.coerce.number().int().positive() });
