import { useEffect, useState } from 'react';
import { supabase } from './lib/supabase.js';
import { safePublicUrl } from './lib/contentValidation.js';
import { OwnerCatalogManager } from './OwnerCatalogManager.jsx';

const draftGames = [
  {
    slug: 'noblesse-casebook', title: 'Noblesse: Casebook', genre: 'Нарративный хоррор',
    status: 'development', tags: ['мистика', 'расследование', 'черновик'],
    description: 'Черновая карточка игрового проекта владельца. Замените описание, обложку и ссылки в режиме владельца.',
  },
];

const statusLabels = { development: 'В разработке', release: 'Релиз', demo: 'Демо' };

export function GamesSection({ isOwner, user }) {
  const [games, setGames] = useState(draftGames);
  const [catalogRows, setCatalogRows] = useState([]);
  const [catalogAvailable, setCatalogAvailable] = useState(false);
  const [loading, setLoading] = useState(!!supabase);
  const [selected, setSelected] = useState(null);

  const reload = async () => {
    if (!supabase) { setLoading(false); return; }
    setLoading(true);
    try {
      const { data, error } = await supabase.from('game_items').select('id,slug,title,description,status,genre,tags,cover_url,launch_url,download_url,details_url,package_url,sort_order').order('sort_order', { ascending: true });
      if (error) throw error;
      const rows = data || [];
      setCatalogAvailable(true);
      setCatalogRows(rows);
      setGames(rows);
    } catch {
      setCatalogAvailable(false);
      setCatalogRows([]);
      setGames(draftGames);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { reload(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section className="content-section games-section" id="games" aria-labelledby="games-title">
      <div className="section-head">
        <p className="section-kicker"><span className="k-line" aria-hidden="true" /><span>NOBLESSE STUDIO</span></p>
        <h2 className="section-title" id="games-title">Игры</h2>
      </div>
      <p className="games-intro">Отдельный каталог игровых проектов: короткие дела, длинные дороги и вещи, которые лучше не открывать после полуночи.</p>

      {!games.length ? <div className="panel games-empty-panel"><p className="panel-title">Пока нет игровых карточек</p><p className="panel-text">Владелец может добавить релиз, демо или проект в разработке.</p></div> : null}
      <div className="games-grid">
        {games.map((game) => {
          const cover = safePublicUrl(game.cover_url) || '/guide-preview.svg';
          const actionUrl = safePublicUrl(game.launch_url || game.download_url || game.package_url || game.details_url);
          const actionLabel = game.launch_url ? 'Запустить' : game.download_url || game.package_url ? 'Скачать' : 'Подробнее';
          return (
            <article className="game-card" key={game.id || game.slug}>
              <div className="game-cover">
                <img src={cover} alt={`Обложка проекта ${game.title}`} loading="lazy" />
                <span className={`game-status status-${game.status || 'development'}`}>{statusLabels[game.status] || statusLabels.development}</span>
              </div>
              <div className="game-card-body">
                <p className="game-genre">{game.genre || 'Игровой проект'}</p>
                <h3>{game.title}</h3>
                <p>{game.description}</p>
                <div className="game-tags">{(game.tags || []).map((tag) => <span key={tag}>{tag}</span>)}</div>
                <div className="game-card-actions">
                  {actionUrl
                    ? <a className="ig-btn primary" href={actionUrl} target="_blank" rel="noreferrer noopener" download={game.download_url ? true : undefined}>{actionLabel}</a>
                    : <button type="button" className="ig-btn primary" onClick={() => setSelected(game)}>{actionLabel}</button>}
                  {game.details_url && actionUrl !== safePublicUrl(game.details_url)
                    ? <a className="ig-btn" href={safePublicUrl(game.details_url)} target="_blank" rel="noreferrer noopener">Подробнее</a>
                    : null}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {loading ? <p className="guide-data-status" role="status">Загружаю каталог…</p> : null}
      {!loading && supabase && !catalogAvailable ? <p className="guide-data-status" role="status">Показан встроенный черновик. Примените SQL-миграцию, чтобы включить каталог Supabase.</p> : null}
      {isOwner ? <OwnerCatalogManager kind="games" items={catalogRows} user={user} isOwner={isOwner} onReload={reload} /> : null}

      {selected && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="game-details-title" onClick={(event) => { if (event.target === event.currentTarget) setSelected(null); }}>
          <div className="modal-panel game-details-panel">
            <div className="modal-head">
              <div><p className="guide-eyebrow">{statusLabels[selected.status] || 'В разработке'}</p><h2 className="modal-title" id="game-details-title">{selected.title}</h2></div>
              <button type="button" className="modal-close" onClick={() => setSelected(null)} aria-label="Закрыть">×</button>
            </div>
            <div className="modal-body"><p>{selected.description}</p><p className="game-genre">{selected.genre || 'Игровой проект'}</p></div>
          </div>
        </div>
      )}
    </section>
  );
}
