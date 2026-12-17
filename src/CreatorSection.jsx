export function CreatorSection({ isOwner, onNavigate }) {
  const destinations = [
    ['guide', 'Путеводитель', 'Маршрут охоты: города, сезоны и заметки архива.'],
    ['music', 'Музыка', 'Отдельный плеер и каталог музыкальных карточек.'],
    ['games', 'Игры', 'Статусы, жанры, превью и ссылки на игровые проекты.'],
  ];

  return (
    <section className="content-section creator-section" id="creator" aria-labelledby="creator-title">
      <div className="section-head">
        <p className="section-kicker"><span className="k-line" aria-hidden="true" /><span>NOBLESSE STUDIO</span></p>
        <h2 className="section-title" id="creator-title">Создатель / Владелец</h2>
      </div>
      <article className="creator-card">
        <p className="creator-index">ARCHIVE OWNER · 01</p>
        <h3>Aitbaev Bekzat</h3>
        <p className="creator-lede">Создатель Noblesse — тёмного архива о дорогах, охоте и историях, которые не заканчиваются на последней странице.</p>
        <p className="creator-copy">Здесь собраны самостоятельные разделы проекта: путеводитель по сюжетным городам «Сверхъестественного», музыкальный архив и каталог игровых разработок. Карточки и материалы редактируются владельцем через Supabase; черновики отмечены отдельно от готовых релизов.</p>
        <div className="creator-signature"><span aria-hidden="true">✦</span><span>NOBLESSE / FIELD NOTES / AFTER DARK</span></div>
      </article>
      <div className="creator-project-grid">
        {destinations.map(([id, title, copy], index) => (
          <button type="button" className="creator-project-card" key={id} onClick={() => onNavigate(id)}>
            <span className="creator-project-number">0{index + 1}</span>
            <strong>{title}</strong>
            <span>{copy}</span>
            <span className="creator-project-arrow" aria-hidden="true">↗</span>
          </button>
        ))}
      </div>
      {isOwner ? (
        <div className="creator-owner-note" role="status">
          <span className="creator-owner-mark" aria-hidden="true">✦</span>
          <p><strong>Режим владельца активен.</strong> Создавайте и редактируйте публичные карточки в разделах «Путеводитель», «Музыка» и «Игры».</p>
        </div>
      ) : null}
    </section>
  );
}
