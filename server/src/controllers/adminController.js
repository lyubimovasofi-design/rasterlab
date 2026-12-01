import { userRepository } from '../repositories/userRepository.js';
import { imageRepository } from '../repositories/imageRepository.js';
import { tagRepository } from '../repositories/tagRepository.js';
import { storageService } from '../services/storageService.js';
import { HttpError } from '../utils/httpError.js';

export const adminController = {
  stats(_req, res) {
    res.json(imageRepository.stats());
  },

  listUsers(req, res) {
    res.json(userRepository.list(req.valid.query));
  },

  updateUser(req, res) {
    const { id } = req.valid.params;
    const patch = req.valid.body;
    const target = userRepository.findById(id);
    if (!target) throw HttpError.notFound('Пользователь не найден');
    if (id === req.user.id) throw HttpError.badRequest('Нельзя изменить собственную роль или заблокировать себя');
    const { passwordHash, ...user } = userRepository.update(id, patch);
    res.json(user);
  },

  deleteUser(req, res) {
    const { id } = req.valid.params;
    if (id === req.user.id) throw HttpError.badRequest('Нельзя удалить собственную учётную запись');
    const files = imageRepository.filesOfUser(id);
    if (!userRepository.delete(id)) throw HttpError.notFound('Пользователь не найден');
    // Записи изображений удалены каскадно, удаляем файлы с диска
    for (const f of files) storageService.remove(f.fileName, f.thumbName);
    tagRepository.deleteOrphans();
    res.status(204).end();
  },
};
