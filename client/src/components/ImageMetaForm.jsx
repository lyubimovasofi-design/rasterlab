import { useState } from 'react';
import { useCategories } from '../hooks/useCategories.js';

/** Форма свойств работы: название, описание, категория, теги, видимость. */
export function useImageMeta(initial = {}) {
  return useState({
    title: initial.title ?? '',
    description: initial.description ?? '',
    categoryId: initial.categoryId ?? '',
    tags: (initial.tags ?? []).join(', '),
    isPublic: initial.isPublic ?? true,
  });
}

/** Преобразует состояние формы в тело запроса API. */
export function metaToPayload(meta) {
  return {
    title: meta.title.trim(),
    description: meta.description.trim(),
    categoryId: meta.categoryId ? Number(meta.categoryId) : null,
    tags: meta.tags.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean).slice(0, 10),
    isPublic: meta.isPublic,
  };
}

export default function ImageMetaForm({ meta, setMeta, error }) {
  const categories = useCategories();
  const set = (key) => (e) => setMeta({ ...meta, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  return (
    <div className="form-grid">
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      <label className="field">
        <span>Название *</span>
        <input value={meta.title} onChange={set('title')} maxLength={100} required autoFocus />
      </label>
      <label className="field">
        <span>Описание</span>
        <textarea value={meta.description} onChange={set('description')} maxLength={1000} rows={3} />
      </label>
      <div className="form-row">
        <label className="field">
          <span>Категория</span>
          <select value={meta.categoryId ?? ''} onChange={set('categoryId')}>
            <option value="">— без категории —</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label className="field">
          <span>Теги (через запятую)</span>
          <input value={meta.tags} onChange={set('tags')} placeholder="пейзаж, закат" />
        </label>
      </div>
      <label className="check">
        <input type="checkbox" checked={meta.isPublic} onChange={set('isPublic')} />
        <span>Опубликовать в общей галерее</span>
      </label>
    </div>
  );
}
