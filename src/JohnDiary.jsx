import { useMemo, useState } from 'react';
import diaryEntries from './data/johnDiary1983_2005.json';

export function JohnDiary() {
  const [year, setYear] = useState(2005);
  const entry = useMemo(() => diaryEntries.find((e) => e.year === year) || diaryEntries[diaryEntries.length - 1], [year]);
  const hasImages = !!(entry.images && entry.images.length);

  return (
    <section className="content-section" id="diary" aria-labelledby="diary-title">
      <div className="section-head">
        <p className="section-kicker"><span className="k-line" aria-hidden="true" />Любимый сериал владельца: Сверхъестественное</p>
        <h2 className="section-title" id="diary-title">Дневник Джона</h2>
      </div>

      <div className="diary-layout">
        <aside className="diary-years" aria-label="Годы дневника">
          <p className="diary-years-label">Годы</p>
          <div className="diary-year-list">
            {diaryEntries.map((e) => (
              <button key={e.year} type="button" className={`year-chip ${year === e.year ? 'active' : ''}`} onClick={() => setYear(e.year)} aria-pressed={year === e.year}>
                <span>{e.year}</span>
              </button>
            ))}
          </div>
        </aside>

        <article className="entry-panel" aria-label={entry.title}>
          <div className="entry-panel-head">
            <p className="scene-kicker"><span className="k-line" aria-hidden="true" />{entry.year}</p>
            <h3 className="entry-panel-title">{entry.title}</h3>
          </div>

          <div className={`entry-media ${!hasImages ? 'empty' : ''}`}>
            {hasImages ? (
              <div className="entry-gallery">
                {entry.images.map((src, i) => (
                  <figure className="entry-photo" key={src + i}>
                    <img src={src} alt={`${entry.title} — фото ${i + 1}`} loading="lazy" decoding="async" draggable="false" />
                  </figure>
                ))}
              </div>
            ) : (
              <div className="photo-slot-empty" aria-hidden="true" />
            )}
          </div>

          <div className="entry-text">
            {(entry.text || []).map((p, i) => <p key={i}>{p}</p>)}
          </div>
        </article>
      </div>
    </section>
  );
}
