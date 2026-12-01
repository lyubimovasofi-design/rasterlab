import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

export default function LoginPage() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const user = await login(form);
      toast(`С возвращением, ${user.username}!`, 'success');
      navigate(location.state?.from || '/', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page auth-page">
      <form className="auth-card" onSubmit={submit} noValidate>
        <h1>Вход</h1>
        <p className="muted">Войдите, чтобы сохранять работы в облаке и ставить отметки.</p>
        {error && <div className="alert alert-error" role="alert">{error}</div>}
        <label className="field">
          <span>E-mail</span>
          <input type="email" autoComplete="email" required value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </label>
        <label className="field">
          <span>Пароль</span>
          <input type="password" autoComplete="current-password" required value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </label>
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Вход…' : 'Войти'}</button>
        <p className="muted small">Нет аккаунта? <Link to="/register">Зарегистрируйтесь</Link></p>
        <details className="demo-hint">
          <summary>Демо-доступ</summary>
          <p>Пользователь: <code>sofia@rasterlab.local</code> / <code>user123</code></p>
          <p>Администратор: <code>admin@rasterlab.local</code> / <code>admin123</code></p>
        </details>
      </form>
    </div>
  );
}
