import { useEffect, useState } from 'react';

const KEY = 'noblesse_cookie_consent_v1';

export function CookieBanner({ onOpenPrivacy, settingsOpen, onOpenSettings, onCloseSettings }) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    try { setShow(!localStorage.getItem(KEY)); } catch { setShow(true); }
  }, []);

  const choose = (value) => {
    try { localStorage.setItem(KEY, value); } catch {}
    setShow(false);
    onCloseSettings?.();
  };

  return (
    <>
      {show && (
        <div className="cookie-banner" role="dialog" aria-label="Cookie" data-intro-rest>
          <p className="cookie-text">
            Сайт использует cookie и локальное хранилище для работы настроек и сессии.{' '}
            <button type="button" className="cookie-link" onClick={onOpenPrivacy}>Политика конфиденциальности</button>
          </p>
          <div className="cookie-banner-actions">
            <button type="button" className="ig-btn" onClick={onOpenSettings}>Настроить</button>
            <button type="button" className="ig-btn primary cookie-accept" onClick={() => choose('accepted')}>Принять</button>
          </div>
        </div>
      )}

      {settingsOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="cookie-settings-title" onClick={(e) => { if (e.target === e.currentTarget) onCloseSettings?.(); }}>
          <div className="modal-panel cookie-settings-panel">
            <div className="modal-head">
              <h2 className="modal-title" id="cookie-settings-title">Настройки Cookie</h2>
              <button type="button" className="modal-close" onClick={onCloseSettings} aria-label="Закрыть">×</button>
            </div>
            <div className="modal-body">
              <p>Необходимое локальное хранилище поддерживает сессию входа и сохраняет выбор Cookie.</p>
              <p>Вы можете принять все используемые Cookie или оставить только необходимые.</p>
              <button type="button" className="cookie-link cookie-policy-action" onClick={onOpenPrivacy}>Политика конфиденциальности</button>
              <div className="cookie-settings-actions">
                <button type="button" className="ig-btn" onClick={() => choose('necessary')}>Только необходимые</button>
                <button type="button" className="ig-btn primary" onClick={() => choose('accepted')}>Принять все</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
