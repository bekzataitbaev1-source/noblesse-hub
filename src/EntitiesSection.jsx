import { useMemo, useState } from 'react';
import { entities } from './data/entities.js';

export function EntitiesSection() {
  const [q, setQ] = useState('');
  const [type, setType] = useState('Все');
  const types = useMemo(() => ['Все', ...Array.from(new Set(entities.map(e => e.type)))], []);
  const filtered = useMemo(() => {
    const qq = q.trim().toLowerCase();
    return entities.filter(e => (type === 'Все' || e.type === type) && (!qq || (e.name + ' ' + e.type + ' ' + e.desc).toLowerCase().includes(qq)));
  }, [q, type]);

  return (
    <section className="content-section" id="entities" aria-labelledby="entities-title">
      <div className="section-head">
        <p className="section-kicker"><span className="k-line" aria-hidden="true" /><span>Любимый сериал владельца: Сверхъестественное</span></p>
        <h2 id="entities-title" className="section-title">Сущности</h2>
      </div>

      <div className="catalog-tools">
        <input className="catalog-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Поиск" aria-label="Поиск по сущностям" />
        <div className="catalog-filters" aria-label="Тип">
          {types.map(t => (
            <button key={t} type="button" className={`filter-chip ${type === t ? 'active' : ''}`} onClick={() => setType(t)}>{t}</button>
          ))}
        </div>
      </div>

      <div className="catalog-grid">
        {filtered.map((e) => (
          <article className="catalog-card" key={e.id}>
            <div className="catalog-media empty">
              {e.image ? <img src={e.image} alt={e.name} loading="lazy" /> : <div className="photo-slot-empty compact" aria-hidden="true" />}
            </div>
            <div className="catalog-body">
              <p className="catalog-type">{e.type}</p>
              <h3 className="catalog-title">{e.name}</h3>
              <p className="catalog-text">{e.desc}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
