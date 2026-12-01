import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCategories } from '../hooks/useCategories.js';
import { EmptyState, ImageCard, Pagination, Spinner } from '../components/ui.jsx';
import HeroSketch from '../components/HeroSketch.jsx';

const SORTS = [
  ['new', 'Сначала новые'],
  ['old', 'Сначала старые'],
  ['popular', 'Популярные'],
  ['title', 'По названию'],
];

export default function GalleryPage() {
  const { user } = useAuth();
  const categories = useCategories();
  // Состояние фильтров хранится в URL — ссылку на выборку можно скопировать
  const [params, setParams] = useSearchParams();
  const search = params.get('search') || '';
  const categoryId = params.get('categoryId') || '';
  const tag = params.get('tag') || '';
  const sort = params.get('sort') || 'new';
  const page = Number(params.get('page')) || 1;

  const [query, setQuery] = useState(search);
  const [data, setData] = useState(null);
  const [tags, setTags] = useState([]);
  const [error, setError] = useState('');

  const update = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries({ page: 1, ...patch }).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (next.get('page') === '1') next.delete('page');
    setParams(next);
  };

  // Поиск с задержкой (debounce), чтобы не слать запрос на каждый символ
  useEffect(() => {
    const t = setTimeout(() => query !== search && update({ search: query }), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  useEffect(() => {
    let cancelled = false;
    setError('');
    api.images({ search, categoryId, tag, sort, page, limit: 12 })
      .then((d) => !cancelled && setData(d))
      .catch((e) => !cancelled && setError(e.message));
    return () => { cancelled = true; };
  }, [search, categoryId, tag, sort, page, user]);

  useEffect(() => {
    api.tags().then(setTags).catch(() => {});
  }, []);

  return (
    <div className="page">
      <section className="hero">
        <div>
          <h1>Редактор растровой графики в браузере</h1>
          <p>Рисуйте, правьте фотографии и храните работы на сервере. Ничего не нужно устанавливать.</p>
          <ul className="hero-facts">
            <li><b>9</b> инструментов: кисть, фигуры, заливка, текст, выделение</li>
            <li><b>11</b> фильтров с предпросмотром</li>
            <li><b>3</b> формата экспорта: PNG, JPEG и WebP</li>
          </ul>
          <div className="hero-actions">
            <Link to="/editor" className="btn btn-primary btn-lg">Открыть редактор</Link>
            {!user && <Link to="/register" className="btn btn-ghost btn-lg">Создать аккаунт</Link>}
          </div>
        </div>
        <HeroSketch />
      </section>
      <h2 className="gallery-title">Работы пользователей</h2>

      <section className="toolbar-row" aria-label="Фильтры">
        <input className="search" type="search" placeholder="Поиск по названию, описанию или автору…"
          value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Поиск" />
        <select value={categoryId} onChange={(e) => update({ categoryId: e.target.value })} aria-label="Категория">
          <option value="">Все категории</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.imagesCount})</option>)}
        </select>
        <select value={sort} onChange={(e) => update({ sort: e.target.value === 'new' ? '' : e.target.value })} aria-label="Сортировка">
          {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </section>

      {tags.length > 0 && (
        <div className="chips" aria-label="Теги">
          {tag && <button className="chip chip-active" onClick={() => update({ tag: '' })}>#{tag} ✕</button>}
          {tags.filter((t) => t.name !== tag).slice(0, 15).map((t) => (
            <button key={t.id} className="chip" onClick={() => update({ tag: t.name })}>#{t.name}</button>
          ))}
        </div>
      )}

      {error && <div className="alert alert-error">{error}</div>}
      {!data && !error && <Spinner />}
      {data && (
        <>
          <p className="muted small">Найдено работ: {data.total}</p>
          {data.items.length === 0 ? (
            <EmptyState title="Ничего не найдено">
              <p className="muted">Попробуйте изменить условия поиска.</p>
            </EmptyState>
          ) : (
            <div className="grid">
              {data.items.map((img) => <ImageCard key={img.id} image={img} />)}
            </div>
          )}
          <Pagination page={data.page} pages={data.pages} onChange={(p) => update({ page: String(p) })} />
        </>
      )}
    </div>
  );
}
