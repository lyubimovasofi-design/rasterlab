import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { Spinner } from './ui.jsx';

/** Защита маршрута на клиенте: требует входа и (опционально) роли. */
export default function ProtectedRoute({ role, children }) {
  const { user, ready, manualLogout } = useAuth();
  const location = useLocation();
  if (!ready) return <Spinner />;
  if (!user && manualLogout) return <Navigate to="/" replace />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (role && user.role !== role) {
    return (
      <div className="page narrow">
        <h1>403 — доступ запрещён</h1>
        <p className="muted">Этот раздел доступен только администраторам.</p>
      </div>
    );
  }
  return children;
}
