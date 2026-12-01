import { createContext, useCallback, useContext, useState } from 'react';

const ToastContext = createContext(() => {});

/** Всплывающие уведомления: toast('Текст', 'success' | 'error' | 'info'). */
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);

  const toast = useCallback((text, type = 'info') => {
    const id = Math.random().toString(36).slice(2);
    setItems((list) => [...list, { id, text, type }]);
    setTimeout(() => setItems((list) => list.filter((t) => t.id !== id)), 3500);
  }, []);

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`toast toast-${t.type}`}>{t.text}</div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
