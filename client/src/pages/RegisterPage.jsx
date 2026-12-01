import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

/** Клиентская валидация дублирует серверную — для мгновенной обратной связи. */
function validate({ email, username, password, password2 }) {
  const errors = {};
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Введите корректный e-mail';
  if (!/^[a-zA-Z0-9_\-а-яА-ЯёЁ]{3,30}$/.test(username)) errors.username = '3–30 символов: буквы, цифры, «_», «-»';
  if (password.length < 6) errors.password = 'Минимум 6 символов';
  if (password !== password2) errors.password2 = 'Пароли не совпадают';
  return errors;
}

export default function RegisterPage() {
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', username: '', password: '', password2: '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (key) => (e) => {
    setForm({ ...form, [key]: e.target.value });
    // Сообщение об ошибке поля скрывается, как только пользователь начинает его исправлять
    if (errors[key]) setErrors(({ [key]: _, ...rest }) => rest);
  };

  const submit = async (e) => {
    e.preventDefault();
    const errs = validate(form);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    setServerError('');
    try {
      const { password2, ...data } = form;
      await register(data);
      toast('Регистрация прошла успешно', 'success');
      navigate('/editor');
    } catch (err) {
      setServerError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const field = (key, label, type = 'text', autoComplete) => (
    <label className={`field ${errors[key] ? 'field-invalid' : ''}`}>
      <span>{label}</span>
      <input type={type} value={form[key]} onChange={set(key)} autoComplete={autoComplete} aria-invalid={Boolean(errors[key])} />
      {errors[key] && <small className="field-error">{errors[key]}</small>}
    </label>
  );

  return (
    <div className="page auth-page">
      <form className="auth-card" onSubmit={submit} noValidate>
        <h1>Регистрация</h1>
        <p className="muted">Создайте аккаунт, чтобы хранить свои работы и делиться ими.</p>
        {serverError && <div className="alert alert-error" role="alert">{serverError}</div>}
        {field('email', 'E-mail', 'email', 'email')}
        {field('username', 'Имя пользователя', 'text', 'username')}
        {field('password', 'Пароль', 'password', 'new-password')}
        {field('password2', 'Повторите пароль', 'password', 'new-password')}
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Создание…' : 'Зарегистрироваться'}</button>
        <p className="muted small">Уже есть аккаунт? <Link to="/login">Войдите</Link></p>
      </form>
    </div>
  );
}
