import { OwnerCatalogManager } from './OwnerCatalogManager.jsx';

function fmtTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function MusicSection({
  tracks, trackIndex, playing, currentTime, duration, volume, error,
  isOwner, user, managedItems, onCatalogChanged,
  onPlayTrack, onToggle, onPrev, onNext, onSeek, onVolume,
}) {
  const t = tracks[trackIndex] || tracks[0];

  return (
    <section className="content-section" id="music" aria-labelledby="music-title">
      <div className="section-head">
        <p className="section-kicker"><span className="k-line" aria-hidden="true" /><span>Музыкальный архив Noblesse</span></p>
        <h2 id="music-title" className="section-title">Музыка</h2>
      </div>

      {t ? (
        <div className="music-layout">
          <div className="music-player">
            <p className="music-now">Сейчас играет</p>
            <h3 className="music-title">{t.title}</h3>
            <p className="music-artist">{t.artist}{t.note ? <span className="music-note"> · {t.note}</span> : null}</p>
            {t.placeholder ? <p className="music-placeholder-note" role="status">Локальная тихая заглушка. Замените файл в public/music на лицензированный трек.</p> : null}

            <div className="music-progress-row">
              <span className="music-time">{fmtTime(currentTime)}</span>
              <input className="music-range" type="range" min="0" max={duration || 0} step="0.5" value={Math.min(currentTime, duration || 0)} onChange={(e) => onSeek(e.target.value)} aria-label="Перемотка" />
              <span className="music-time">{fmtTime(duration)}</span>
            </div>

            <div className="music-controls">
              <button type="button" className="ig-btn" onClick={onPrev} aria-label="Предыдущий трек" disabled={!tracks.length}>Назад</button>
              <button type="button" className="ig-btn primary music-play" onClick={onToggle} aria-label={playing ? 'Пауза' : 'Воспроизвести'} disabled={!tracks.length}>
                {playing ? 'Пауза' : 'Играть'}
              </button>
              <button type="button" className="ig-btn" onClick={onNext} aria-label="Следующий трек" disabled={!tracks.length}>Дальше</button>
            </div>

            <label className="music-volume">
              <span>Громкость</span>
              <input className="music-range" type="range" min="0" max="1" step="0.01" value={volume} onChange={(e) => onVolume(Number(e.target.value))} aria-label="Громкость" />
            </label>
            {error ? <p className="owner-error" role="status">{error}</p> : null}
          </div>

          <div className="music-list" aria-label="Треклист">
            {tracks.map((tr, i) => {
              const active = i === trackIndex;
              return (
                <button key={tr.id} type="button" className={`music-track ${active ? 'active' : ''}`} onClick={() => onPlayTrack(i)} aria-pressed={active}>
                  <span className="music-track-num">{String(i + 1).padStart(2, '0')}</span>
                  <span className="music-track-main">
                    <span className="music-track-title">{tr.title}</span>
                    <span className="music-track-artist">{tr.artist}</span>
                  </span>
                  <span className="music-track-note">{tr.note}</span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="panel music-empty-panel">
          <p className="panel-title">Архив пока пуст</p>
          <p className="panel-text">Владелец может добавить первую музыкальную карточку ниже.</p>
        </div>
      )}

      {isOwner ? <OwnerCatalogManager kind="music" items={managedItems} user={user} isOwner={isOwner} onReload={onCatalogChanged} /> : null}
    </section>
  );
}
