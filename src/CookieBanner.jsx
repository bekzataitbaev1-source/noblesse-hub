import { useEffect, useState } from 'react';

const KEY = 'noblesse_cookie_consent_v1';

export function CookieBanner({ onOpenPrivacy }) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    try { setShow(!localStorage.getItem(KEY)); } catch { setShow(true); }
  }, []);

  const accept = () => {
    try { localStorage.setItem(KEY, '1'); } catch {}
    setShow(false);
  };

  if (!show) return null;
  return (
    <div className="cookie-banner" role="dialog" aria-label="Cookie" data-intro-rest>
      <p className="cookie-text">
        Сайт использует cookie и локальное хранилище для работы настроек и сессии.{' '}
        <button type="button" className="cookie-link" onClick={onOpenPrivacy}>Политика конфиденциальности</button>
      </p>
      <button type="button" className="ig-btn primary cookie-accept" onClick={accept}>Принять</button>
    </div>
  );
}
