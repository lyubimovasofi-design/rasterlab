import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useToast } from '../context/ToastContext.jsx';
import { EmptyState, ImageCard, Pagination, Spinner } from '../components/ui.jsx';

export default function MyWorksPage() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('new');

  const load = useCallback(() => {
    api.myImages({ page, search, sort, limit: 12 }).then(setData).catch((e) => toast(e.message, 'error'));
  }, [page, search, sort, toast]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  const remove = async (img) => {
    if (!window.confirm(`Удалить работу «${img.title}»?`)) return;
    try {
      await api.deleteImage(img.id);
      toast('Работа удалена', 'success');
      load();
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  const toggleVisibility = async (img) => {
    try {
      await api.updateImage(img.id, { isPublic: !img.isPublic });
      toast(img.isPublic ? 'Работа скрыта из галереи' : 'Работа опубликована', 'success');
      load();
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  return (
    <div className="page">
      <div className="page-head">
        <h1>Мои работы</h1>
        <Link to="/editor" className="btn btn-primary">+ Новая работа</Link>
      </div>
      <div className="toolbar-row">
        <input className="search" type="search" placeholder="Поиск по моим работам…" value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }} aria-label="Поиск" />
        <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Сортировка">
          <option value="new">Сначала новые</option>
          <option value="old">Сначала старые</option>
          <option value="popular">Популярные</option>
          <option value="title">По названию</option>
        </select>
      </div>
      {!data ? <Spinner /> : data.items.length === 0 ? (
        <EmptyState title={search ? 'Ничего не найдено' : 'У вас пока нет сохранённых работ'}>
          {!search && <Link to="/editor" className="btn btn-primary">Нарисовать первую</Link>}
        </EmptyState>
      ) : (
        <>
          <p className="muted small">Всего: {data.total}</p>
          <div className="grid">
            {data.items.map((img) => (
              <ImageCard key={img.id} image={img} showVisibility actions={<>
                <Link to={`/editor/${img.id}`} className="btn btn-sm btn-primary">Редактировать</Link>
                <button className="btn btn-sm btn-ghost" onClick={() => toggleVisibility(img)}>
                  {img.isPublic ? 'Скрыть' : 'Опубликовать'}
                </button>
                <button className="btn btn-sm btn-danger" onClick={() => remove(img)} aria-label="Удалить">🗑</button>
              </>} />
            ))}
          </div>
          <Pagination page={data.page} pages={data.pages} onChange={setPage} />
        </>
      )}
    </div>
  );
}
