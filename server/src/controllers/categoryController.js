import { categoryRepository } from '../repositories/categoryRepository.js';
import { tagRepository } from '../repositories/tagRepository.js';
import { HttpError } from '../utils/httpError.js';

export const categoryController = {
  list(_req, res) {
    res.json(categoryRepository.list());
  },

  create(req, res) {
    const { name } = req.valid.body;
    if (categoryRepository.findByName(name)) throw HttpError.conflict('Такая категория уже существует');
    res.status(201).json(categoryRepository.create(name));
  },

  update(req, res) {
    const { id } = req.valid.params;
    const { name } = req.valid.body;
    if (!categoryRepository.findById(id)) throw HttpError.notFound('Категория не найдена');
    const same = categoryRepository.findByName(name);
    if (same && same.id !== id) throw HttpError.conflict('Такая категория уже существует');
    res.json(categoryRepository.update(id, name));
  },

  remove(req, res) {
    // Изображения категории не удаляются: внешний ключ ON DELETE SET NULL
    if (!categoryRepository.delete(req.valid.params.id)) throw HttpError.notFound('Категория не найдена');
    res.status(204).end();
  },

  tags(_req, res) {
    res.json(tagRepository.listPopular());
  },
};
