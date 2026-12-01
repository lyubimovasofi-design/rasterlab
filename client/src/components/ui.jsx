import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import AuthImage from './AuthImage.jsx';

export function Spinner({ label = 'Загрузка…' }) {
  return (
    <div className="spinner-wrap" role="status">
      <span className="spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function EmptyState({ title, children }) {
  return (
    <div className="empty">
      <div className="empty-icon" aria-hidden="true">▦</div>
      <h3>{title}</h3>
      {children}
    </div>
  );
}

export function Pagination({ page, pages, onChange }) {
  if (pages <= 1) return null;
  const nums = [];
  for (let p = Math.max(1, page - 2); p <= Math.min(pages, page + 2); p++) nums.push(p);
  return (
    <nav className="pagination" aria-label="Страницы">
      <button className="btn btn-ghost" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Предыдущая страница">‹</button>
      {nums[0] > 1 && <span className="muted">…</span>}
      {nums.map((p) => (
        <button key={p} className={`btn ${p === page ? 'btn-primary' : 'btn-ghost'}`} onClick={() => onChange(p)} aria-current={p === page ? 'page' : undefined}>
          {p}
        </button>
      ))}
      {nums[nums.length - 1] < pages && <span className="muted">…</span>}
      <button className="btn btn-ghost" disabled={page >= pages} onClick={() => onChange(page + 1)} aria-label="Следующая страница">›</button>
    </nav>
  );
}

export function Modal({ title, onClose, children, footer, wide }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? 'modal-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <header className="modal-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Закрыть">✕</button>
        </header>
        <div className="modal-body">{children}</div>
        {footer && <footer className="modal-foot">{footer}</footer>}
      </div>
    </div>
  );
}

export function formatDate(s) {
  if (!s) return '';
  const d = new Date(`${s.replace(' ', 'T')}Z`);
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
}

export function formatBytes(n) {
  if (n < 1024) return `${n} Б`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} КБ`;
  return `${(n / 1024 / 1024).toFixed(2)} МБ`;
}

export function ImageCard({ image, showVisibility, actions }) {
  return (
    <article className="card">
      <Link to={`/images/${image.id}`} className="card-thumb">
        <AuthImage src={image.thumbUrl} isPublic={image.isPublic} alt={image.title} />
        {showVisibility && (
          <span className={`badge ${image.isPublic ? 'badge-green' : 'badge-gray'}`}>
            {image.isPublic ? 'Публичная' : 'Приватная'}
          </span>
        )}
      </Link>
      <div className="card-body">
        <Link to={`/images/${image.id}`} className="card-title">{image.title}</Link>
        <div className="card-meta">
          <span>@{image.author}</span>
          <span title="Отметки «нравится»">♥ {image.likesCount}</span>
        </div>
        <div className="card-meta muted">
          <span>{image.width}×{image.height}</span>
          {image.category && <span>{image.category}</span>}
        </div>
        {actions && <div className="card-actions">{actions}</div>}
      </div>
    </article>
  );
}
