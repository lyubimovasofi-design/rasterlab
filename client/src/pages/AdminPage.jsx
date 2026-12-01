import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { Pagination, Spinner, formatBytes, formatDate } from '../components/ui.jsx';

function lastDays(n) {
  const days = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - i);
    days.push(d.toISOString().slice(0, 10));
  }
  return days;
}

function ActivityChart({ perDay }) {
  const days = lastDays(14);
  const map = Object.fromEntries(perDay.map((d) => [d.day, d.count]));
  const values = days.map((d) => map[d] || 0);
  const max = Math.max(4, ...values);
  const W = 560; const H = 160; const bw = W / days.length;
  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H + 24}`} role="img" aria-label="Новые работы за 14 дней">
        {values.map((v, i) => {
          const h = (v / max) * H;
          return (
            <g key={days[i]}>
              <rect x={i * bw + 4} y={H - h} width={bw - 8} height={Math.max(h, 1)} rx="3" className="bar">
                <title>{`${days[i]}: ${v}`}</title>
              </rect>
              {v > 0 && <text x={i * bw + bw / 2} y={H - h - 4} textAnchor="middle" className="bar-label">{v}</text>}
              <text x={i * bw + bw / 2} y={H + 16} textAnchor="middle" className="axis-label">{days[i].slice(8)}</text>
            </g>
          );
        })}
      </svg>
      <figcaption className="muted small">Новые работы по дням (последние 14 дней)</figcaption>
    </figure>
  );
}

function StatsTab() {
  const [stats, setStats] = useState(null);
  useEffect(() => { api.stats().then(setStats); }, []);
  if (!stats) return <Spinner />;
  const cards = [
    ['Пользователи', stats.users, `заблокировано: ${stats.blockedUsers}`],
    ['Работы', stats.images, `публичных: ${stats.publicImages}`],
    ['Отметки «нравится»', stats.likes, ''],
    ['Категории / теги', `${stats.categories} / ${stats.tags}`, ''],
    ['Объём хранилища', formatBytes(stats.storageBytes), ''],
  ];
  return (
    <>
      <div className="stat-grid">
        {cards.map(([label, value, hint]) => (
          <div key={label} className="stat">
            <div className="stat-label">{label}</div>
            <div className="stat-value">{value}</div>
            {hint && <div className="muted small">{hint}</div>}
          </div>
        ))}
      </div>
      <ActivityChart perDay={stats.imagesPerDay} />
    </>
  );
}

function UsersTab() {
  const { user: me } = useAuth();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const load = useCallback(() => {
    api.users({ search, page, limit: 10 }).then(setData).catch((e) => toast(e.message, 'error'));
  }, [search, page, toast]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  const patch = async (u, body, msg) => {
    try {
      await api.updateUser(u.id, body);
      toast(msg, 'success');
      load();
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  const remove = async (u) => {
    if (!window.confirm(`Удалить пользователя ${u.username} и все его работы (${u.imagesCount})?`)) return;
    try {
      await api.deleteUser(u.id);
      toast('Пользователь удалён', 'success');
      load();
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  return (
    <>
      <input className="search" type="search" placeholder="Поиск по e-mail или имени…" value={search}
        onChange={(e) => { setSearch(e.target.value); setPage(1); }} aria-label="Поиск пользователей" />
      {!data ? <Spinner /> : (
        <>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>ID</th><th>Пользователь</th><th>E-mail</th><th>Роль</th><th>Работ</th><th>Регистрация</th><th>Статус</th><th /></tr>
              </thead>
              <tbody>
                {data.items.map((u) => {
                  const self = u.id === me.id;
                  return (
                    <tr key={u.id} className={u.isBlocked ? 'row-muted' : ''}>
                      <td>{u.id}</td>
                      <td>{u.username}{self && <span className="muted"> (вы)</span>}</td>
                      <td>{u.email}</td>
                      <td>
                        <select value={u.role} disabled={self} aria-label="Роль"
                          onChange={(e) => patch(u, { role: e.target.value }, `Роль ${u.username} изменена`)}>
                          <option value="user">user</option>
                          <option value="admin">admin</option>
                        </select>
                      </td>
                      <td>{u.imagesCount}</td>
                      <td>{formatDate(u.createdAt)}</td>
                      <td>{u.isBlocked ? <span className="badge badge-red">заблокирован</span> : <span className="badge badge-green">активен</span>}</td>
                      <td className="nowrap">
                        <button className="btn btn-sm btn-ghost" disabled={self}
                          onClick={() => patch(u, { isBlocked: !u.isBlocked }, u.isBlocked ? 'Пользователь разблокирован' : 'Пользователь заблокирован')}>
                          {u.isBlocked ? 'Разблокировать' : 'Заблокировать'}
                        </button>
                        <button className="btn btn-sm btn-danger" disabled={self} onClick={() => remove(u)} aria-label="Удалить">🗑</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination page={data.page} pages={data.pages} onChange={setPage} />
        </>
      )}
    </>
  );
}

function CategoriesTab() {
  const toast = useToast();
  const [list, setList] = useState(null);
  const [name, setName] = useState('');
  const [editId, setEditId] = useState(null);
  const [editName, setEditName] = useState('');

  const load = useCallback(() => api.categories().then(setList), []);
  useEffect(() => { load(); }, [load]);

  const run = async (fn, msg) => {
    try {
      await fn();
      toast(msg, 'success');
      load();
      return true;
    } catch (e) {
      toast(e.message, 'error');
      return false;
    }
  };

  if (!list) return <Spinner />;
  return (
    <>
      <form className="inline-form" onSubmit={async (e) => {
        e.preventDefault();
        if (await run(() => api.createCategory(name.trim()), 'Категория добавлена')) setName('');
      }}>
        <input placeholder="Новая категория" value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={40} required />
        <button className="btn btn-primary">Добавить</button>
      </form>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>ID</th><th>Название</th><th>Публичных работ</th><th /></tr></thead>
          <tbody>
            {list.map((c) => (
              <tr key={c.id}>
                <td>{c.id}</td>
                <td>
                  {editId === c.id ? (
                    <input value={editName} onChange={(e) => setEditName(e.target.value)} autoFocus aria-label="Название" />
                  ) : c.name}
                </td>
                <td>{c.imagesCount}</td>
                <td className="nowrap">
                  {editId === c.id ? (
                    <>
                      <button className="btn btn-sm btn-primary" onClick={async () => {
                        if (await run(() => api.updateCategory(c.id, editName.trim()), 'Категория переименована')) setEditId(null);
                      }}>Сохранить</button>
                      <button className="btn btn-sm btn-ghost" onClick={() => setEditId(null)}>Отмена</button>
                    </>
                  ) : (
                    <>
                      <button className="btn btn-sm btn-ghost" onClick={() => { setEditId(c.id); setEditName(c.name); }}>Переименовать</button>
                      <button className="btn btn-sm btn-danger" onClick={() => window.confirm(`Удалить категорию «${c.name}»? Работы останутся без категории.`)
                        && run(() => api.deleteCategory(c.id), 'Категория удалена')}>🗑</button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

const TABS = [
  ['stats', 'Статистика', StatsTab],
  ['users', 'Пользователи', UsersTab],
  ['categories', 'Категории', CategoriesTab],
];

export default function AdminPage() {
  const [tab, setTab] = useState('stats');
  const Current = TABS.find(([id]) => id === tab)[2];
  return (
    <div className="page">
      <h1>Админ-панель</h1>
      <div className="tabs" role="tablist">
        {TABS.map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={`tab ${tab === id ? 'tab-active' : ''}`} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>
      <div className="tab-panel" role="tabpanel"><Current /></div>
    </div>
  );
}
