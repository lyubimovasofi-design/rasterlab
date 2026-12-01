// Клиент REST API. Токен JWT хранится в localStorage и передаётся в заголовке Authorization.

const TOKEN_KEY = 'rasterlab.token';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };

async function request(method, url, body) {
  const headers = {};
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let res;
  try {
    res = await fetch(`/api${url}`, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch {
    throw new ApiError(0, 'Сервер недоступен. Проверьте подключение.');
  }

  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token) onUnauthorized();
    throw new ApiError(res.status, data.error || `Ошибка ${res.status}`, data.details);
  }
  return data;
}

const qs = (params = {}) => {
  const s = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== '' && v !== null));
  const str = s.toString();
  return str ? `?${str}` : '';
};

export const api = {
  register: (data) => request('POST', '/auth/register', data),
  login: (data) => request('POST', '/auth/login', data),
  me: () => request('GET', '/auth/me'),

  images: (params) => request('GET', `/images${qs(params)}`),
  myImages: (params) => request('GET', `/images/mine${qs(params)}`),
  image: (id) => request('GET', `/images/${id}`),
  createImage: (data) => request('POST', '/images', data),
  updateImage: (id, data) => request('PUT', `/images/${id}`, data),
  deleteImage: (id) => request('DELETE', `/images/${id}`),
  like: (id) => request('POST', `/images/${id}/like`),
  unlike: (id) => request('DELETE', `/images/${id}/like`),

  categories: () => request('GET', '/categories'),
  createCategory: (name) => request('POST', '/categories', { name }),
  updateCategory: (id, name) => request('PUT', `/categories/${id}`, { name }),
  deleteCategory: (id) => request('DELETE', `/categories/${id}`),
  tags: () => request('GET', '/tags'),

  stats: () => request('GET', '/admin/stats'),
  users: (params) => request('GET', `/admin/users${qs(params)}`),
  updateUser: (id, data) => request('PATCH', `/admin/users/${id}`, data),
  deleteUser: (id) => request('DELETE', `/admin/users/${id}`),

  /** Загружает PNG (в т. ч. приватный — с токеном) и возвращает Blob. */
  async fetchBlob(url) {
    const token = tokenStore.get();
    const res = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
    if (!res.ok) throw new ApiError(res.status, 'Не удалось загрузить изображение');
    return res.blob();
  },
};
