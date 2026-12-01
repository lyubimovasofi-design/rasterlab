import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import AuthImage from '../components/AuthImage.jsx';
import ImageMetaForm, { metaToPayload, useImageMeta } from '../components/ImageMetaForm.jsx';
import { Modal, Spinner, formatBytes, formatDate } from '../components/ui.jsx';

function EditMetaModal({ image, onClose, onSaved }) {
  const [meta, setMeta] = useImageMeta(image);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      onSaved(await api.updateImage(image.id, metaToPayload(meta)));
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };
  return (
    <Modal title="Свойства работы" onClose={onClose}
      footer={<>
        <button className="btn btn-ghost" onClick={onClose}>Отмена</button>
        <button className="btn btn-primary" onClick={save} disabled={busy || !meta.title.trim()}>Сохранить</button>
      </>}>
      <ImageMetaForm meta={meta} setMeta={setMeta} error={error} />
    </Modal>
  );
}

export default function ImagePage() {
  const { id } = useParams();
  const { user, isAdmin } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [image, setImage] = useState(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    setImage(null);
    setError('');
    api.image(id).then(setImage).catch((e) => setError(e.message));
  }, [id, user]);

  if (error) {
    return (
      <div className="page narrow center">
        <h1>Работа не найдена</h1>
        <p className="muted">{error}</p>
        <Link to="/" className="btn btn-primary">В галерею</Link>
      </div>
    );
  }
  if (!image) return <Spinner />;

  const isOwner = user?.id === image.userId;
  const canEdit = isOwner || isAdmin;

  const toggleLike = async () => {
    if (!user) return navigate('/login', { state: { from: `/images/${id}` } });
    try {
      setImage(image.likedByMe ? await api.unlike(image.id) : await api.like(image.id));
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  const remove = async () => {
    if (!window.confirm(`Удалить работу «${image.title}»? Действие необратимо.`)) return;
    try {
      await api.deleteImage(image.id);
      toast('Работа удалена', 'success');
      navigate(isOwner ? '/my' : '/');
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  const download = async () => {
    const blob = await api.fetchBlob(image.fileUrl);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${image.title.replace(/[\\/:*?"<>|]+/g, '_')}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  return (
    <div className="page">
      <Link to={-1} className="back-link" onClick={(e) => { e.preventDefault(); navigate(-1); }}>← Назад</Link>
      <div className="image-view">
        <div className="image-stage checkerboard">
          <AuthImage src={image.fileUrl} isPublic={image.isPublic} alt={image.title} />
        </div>
        <aside className="image-info">
          <h1>{image.title}</h1>
          <div className="author-line">
            <span className="avatar">{image.author[0].toUpperCase()}</span>
            <span>@{image.author}</span>
            {!image.isPublic && <span className="badge badge-gray">Приватная</span>}
          </div>
          {image.description && <p className="description">{image.description}</p>}
          <dl className="props">
            <dt>Размер</dt><dd>{image.width} × {image.height} px</dd>
            <dt>Файл</dt><dd>PNG, {formatBytes(image.fileSize)}</dd>
            <dt>Категория</dt><dd>{image.category || '—'}</dd>
            <dt>Создана</dt><dd>{formatDate(image.createdAt)}</dd>
            {image.updatedAt !== image.createdAt && <><dt>Изменена</dt><dd>{formatDate(image.updatedAt)}</dd></>}
          </dl>
          {image.tags.length > 0 && (
            <div className="chips">
              {image.tags.map((t) => <Link key={t} to={`/?tag=${encodeURIComponent(t)}`} className="chip">#{t}</Link>)}
            </div>
          )}
          <div className="actions-col">
            <button className={`btn ${image.likedByMe ? 'btn-like-on' : 'btn-ghost'}`} onClick={toggleLike} aria-pressed={image.likedByMe}>
              ♥ {image.likedByMe ? 'Нравится' : 'Нравится?'} · {image.likesCount}
            </button>
            <button className="btn btn-ghost" onClick={download}>⬇ Скачать PNG</button>
            {isOwner ? (
              <Link to={`/editor/${image.id}`} className="btn btn-primary">✎ Редактировать</Link>
            ) : (
              <Link to={`/editor?from=${image.id}`} className="btn btn-primary">Открыть копию в редакторе</Link>
            )}
            {canEdit && <button className="btn btn-ghost" onClick={() => setEditing(true)}>Свойства…</button>}
            {canEdit && <button className="btn btn-danger" onClick={remove}>Удалить</button>}
          </div>
        </aside>
      </div>
      {editing && (
        <EditMetaModal image={image} onClose={() => setEditing(false)}
          onSaved={(img) => { setImage(img); setEditing(false); toast('Изменения сохранены', 'success'); }} />
      )}
    </div>
  );
}
