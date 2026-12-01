import { useEffect, useState } from 'react';
import { api } from '../api.js';

/**
 * Изображение с сервера. Публичные картинки грузятся обычным <img>,
 * приватные — через fetch с JWT (тег <img> не умеет передавать заголовки).
 */
export default function AuthImage({ src, isPublic, alt, ...rest }) {
  const [url, setUrl] = useState(isPublic ? src : null);

  useEffect(() => {
    if (isPublic) {
      setUrl(src);
      return undefined;
    }
    let objectUrl;
    let cancelled = false;
    api.fetchBlob(src)
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => setUrl(null));
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [src, isPublic]);

  if (!url) return <div className="img-placeholder" aria-label={alt} />;
  return <img src={url} alt={alt} loading="lazy" {...rest} />;
}
