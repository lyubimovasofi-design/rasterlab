import { transaction } from '../db/index.js';
import { imageRepository } from '../repositories/imageRepository.js';
import { categoryRepository } from '../repositories/categoryRepository.js';
import { tagRepository } from '../repositories/tagRepository.js';
import { storageService, decodePngDataUrl } from './storageService.js';
import { HttpError } from '../utils/httpError.js';

// Бизнес-логика работы с изображениями и правила доступа.

export const canView = (image, user) =>
  image.isPublic || (user && (user.id === image.userId || user.role === 'admin'));

export const canEdit = (image, user) =>
  Boolean(user) && (user.id === image.userId || user.role === 'admin');

/** Убирает служебные поля (имена файлов) из ответа API. */
export function toPublicImage(image) {
  if (!image) return null;
  const { fileName, thumbName, ...rest } = image;
  return {
    ...rest,
    fileUrl: `/api/images/${image.id}/file`,
    thumbUrl: `/api/images/${image.id}/thumb`,
  };
}

function assertCategory(categoryId) {
  if (categoryId && !categoryRepository.findById(categoryId)) {
    throw HttpError.badRequest('Категория не найдена');
  }
}

function getOr404(id, user) {
  const image = imageRepository.findById(id, user?.id ?? 0);
  if (!image || !canView(image, user)) throw HttpError.notFound('Изображение не найдено');
  return image;
}

export const imageService = {
  get(id, user) {
    return getOr404(id, user);
  },

  listPublic(query, user) {
    const page = imageRepository.search({ ...query, viewerId: user?.id ?? 0 });
    return { ...page, items: page.items.map(toPublicImage) };
  },

  listMine(query, user) {
    const page = imageRepository.search({ ...query, ownerId: user.id, viewerId: user.id });
    return { ...page, items: page.items.map(toPublicImage) };
  },

  create(data, user) {
    assertCategory(data.categoryId);
    const image = decodePngDataUrl(data.imageData);
    const thumb = decodePngDataUrl(data.thumbData);
    const fileName = storageService.save(image.buffer);
    const thumbName = storageService.save(thumb.buffer);
    try {
      const id = transaction((db) => {
        const newId = imageRepository.insert(db, {
          ...data,
          userId: user.id,
          width: image.width,
          height: image.height,
          fileName,
          thumbName,
          fileSize: image.buffer.length,
        });
        tagRepository.setImageTags(db, newId, data.tags);
        return newId;
      });
      return toPublicImage(imageRepository.findById(id, user.id));
    } catch (err) {
      // транзакция откатилась — файлы на диске тоже не нужны
      storageService.remove(fileName, thumbName);
      throw err;
    }
  },

  update(id, data, user) {
    const existing = getOr404(id, user);
    if (!canEdit(existing, user)) throw HttpError.forbidden('Можно изменять только свои работы');
    if (data.categoryId !== undefined) assertCategory(data.categoryId);

    const patch = { ...data };
    let newFiles = [];
    if (data.imageData) {
      const image = decodePngDataUrl(data.imageData);
      const thumb = decodePngDataUrl(data.thumbData);
      patch.fileName = storageService.save(image.buffer);
      patch.thumbName = storageService.save(thumb.buffer);
      patch.width = image.width;
      patch.height = image.height;
      patch.fileSize = image.buffer.length;
      newFiles = [patch.fileName, patch.thumbName];
    }

    try {
      transaction((db) => {
        imageRepository.update(db, id, patch);
        if (data.tags) tagRepository.setImageTags(db, id, data.tags);
      });
    } catch (err) {
      storageService.remove(...newFiles);
      throw err;
    }
    if (newFiles.length) storageService.remove(existing.fileName, existing.thumbName);
    if (data.tags) tagRepository.deleteOrphans();
    return toPublicImage(imageRepository.findById(id, user.id));
  },

  remove(id, user) {
    const existing = getOr404(id, user);
    if (!canEdit(existing, user)) throw HttpError.forbidden('Можно удалять только свои работы');
    imageRepository.delete(id);
    storageService.remove(existing.fileName, existing.thumbName);
    tagRepository.deleteOrphans();
  },

  like(id, user) {
    getOr404(id, user);
    imageRepository.like(user.id, id);
    return toPublicImage(imageRepository.findById(id, user.id));
  },

  unlike(id, user) {
    getOr404(id, user);
    imageRepository.unlike(user.id, id);
    return toPublicImage(imageRepository.findById(id, user.id));
  },

  /** Путь к файлу изображения или миниатюры с проверкой прав доступа. */
  filePath(id, user, kind) {
    const image = getOr404(id, user);
    return storageService.pathOf(kind === 'thumb' ? image.thumbName : image.fileName);
  },
};
