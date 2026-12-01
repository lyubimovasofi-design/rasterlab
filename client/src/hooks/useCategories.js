import { useEffect, useState } from 'react';
import { api } from '../api.js';

export function useCategories() {
  const [categories, setCategories] = useState([]);
  useEffect(() => {
    api.categories().then(setCategories).catch(() => setCategories([]));
  }, []);
  return categories;
}
