import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Layout() {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const isEditor = location.pathname.startsWith('/editor');

  const close = () => setMenuOpen(false);

  return (
    <div className={`app ${isEditor ? 'app-editor' : ''}`}>
      <header className="topbar">
        <Link to="/" className="logo" onClick={close}>
          <img src="/favicon.svg" alt="" width="28" height="28" />
          <span>RasterLab</span>
        </Link>
        <button className="icon-btn burger" aria-label="Меню" aria-expanded={menuOpen} onClick={() => setMenuOpen((v) => !v)}>☰</button>
        <nav className={`nav ${menuOpen ? 'nav-open' : ''}`} onClick={close}>
          <NavLink to="/" end>Галерея</NavLink>
          <NavLink to="/editor">Редактор</NavLink>
          {user && <NavLink to="/my">Мои работы</NavLink>}
          {isAdmin && <NavLink to="/admin">Админ-панель</NavLink>}
          <div className="nav-spacer" />
          {user ? (
            <div className="user-box">
              <span className="avatar" aria-hidden="true">{user.username[0].toUpperCase()}</span>
              <span className="user-name">
                {user.username}
                {isAdmin && <span className="badge badge-purple">admin</span>}
              </span>
              <button className="btn btn-ghost btn-sm" onClick={() => { logout(true); navigate('/', { replace: true }); }}>Выйти</button>
            </div>
          ) : (
            <div className="user-box">
              <NavLink to="/login" className="btn btn-ghost btn-sm">Войти</NavLink>
              <NavLink to="/register" className="btn btn-primary btn-sm">Регистрация</NavLink>
            </div>
          )}
        </nav>
      </header>
      <main className={isEditor ? 'main-editor' : 'main'}>
        <Outlet />
      </main>
      {!isEditor && (
        <footer className="footer">
          RasterLab · курсовой проект «Разработка SPA графического редактора растровой графики» · 2026
        </footer>
      )}
    </div>
  );
}
