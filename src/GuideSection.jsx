import { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from './lib/supabase.js';
import { guideLocations } from './data/guideLocations.js';
import { cleanText, publicStoragePath, safeFileExtension, safePublicUrl, slugify, validateUpload } from './lib/contentValidation.js';

const MAP_WIDTH = 1000;
const MAP_HEIGHT = 620;

function mapPoint(location) {
  return {
    x: 28 + (Number(location.x_pct) / 100) * 944,
    y: 30 + (Number(location.y_pct) / 100) * 548,
  };
}

function UnitedStatesMap({ locations, selectedSlug, onSelect, onHover }) {
  const points = locations.map((location) => ({ location, ...mapPoint(location) }));
  const route = points.map((point, index) => `${index ? 'L' : 'M'} ${point.x} ${point.y}`).join(' ');

  return (
    <svg className="guide-map" viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`} role="group" aria-label="Интерактивная карта охотничьего маршрута по США">
      <defs>
        <linearGradient id="us-land" x1="150" y1="80" x2="800" y2="520" gradientUnits="userSpaceOnUse">
          <stop stopColor="#27151a" />
          <stop offset="1" stopColor="#111217" />
        </linearGradient>
        <pattern id="map-grid" width="40" height="40" patternUnits="userSpaceOnUse">
          <path d="M40 0H0V40" fill="none" stroke="#e9b8c2" strokeOpacity=".07" />
        </pattern>
        <filter id="pin-glow" x="-200%" y="-200%" width="500%" height="500%">
          <feGaussianBlur stdDeviation="6" result="blur" />
          <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>
      <rect x="10" y="12" width="980" height="588" rx="24" fill="#090a0f" />
      <rect x="10" y="12" width="980" height="588" rx="24" fill="url(#map-grid)" />
      <path
        className="guide-us-land"
        d="M86 120 126 86 180 72 220 54 278 63 313 47 350 59 387 47 420 63 455 55 485 72 530 64 556 75 594 70 628 85 665 78 697 95 736 89 767 105 798 102 824 117 856 118 885 140 917 151 938 181 921 209 933 238 916 266 922 291 909 320 922 349 904 382 915 411 894 438 875 455 859 482 834 500 810 518 786 527 766 547 741 544 723 565 693 551 675 568 651 550 627 559 607 540 584 551 564 531 538 541 518 519 492 528 471 509 447 517 425 498 398 503 377 485 351 490 334 469 307 476 287 458 262 462 241 443 217 447 196 428 171 430 153 411 129 406 115 384 97 370 89 343 74 321 79 294 64 269 75 246 65 219 78 196 69 172 83 152Z"
        fill="url(#us-land)"
        stroke="#9b4859"
        strokeOpacity=".65"
        strokeWidth="2"
      />
      <path d="M179 106c68 24 98 57 118 104s18 99 5 148m62-296c22 60 24 110 17 166s-22 115-34 173m95-331c-6 69-2 119 11 171s31 102 49 151m68-285c-16 67-14 123 0 173s33 94 52 128m65-254c-25 64-33 113-23 160s28 79 47 112" fill="none" stroke="#d7b0b8" strokeOpacity=".13" strokeWidth="1" />
      <path d="M85 210c182 34 313 41 445 25s247-20 369-3M86 307c166 30 302 40 444 28s249-20 374-4M108 404c151 24 293 29 420 18s243-23 345-13" fill="none" stroke="#d7b0b8" strokeOpacity=".12" strokeWidth="1" />
      <text x="38" y="50" className="guide-map-label">CONTINENTAL UNITED STATES</text>
      <text x="40" y="574" className="guide-map-coordinates">ARCHIVE GRID · {locations.length} FIELD NOTES</text>
      {route && points.length > 1 ? <path d={route} className="guide-route-line" /> : null}
      {points.map(({ location, x, y }, index) => {
        const active = location.slug === selectedSlug;
        return (
          <g
            key={location.slug}
            className={`guide-pin ${active ? 'active' : ''}`}
            transform={`translate(${x} ${y})`}
            role="button"
            tabIndex="0"
            aria-label={`${location.city}, ${location.state}. ${location.tooltip}`}
            aria-pressed={active}
            onMouseEnter={() => onHover(location)}
            onMouseLeave={() => onHover(null)}
            onFocus={() => onHover(location)}
            onBlur={() => onHover(null)}
            onClick={() => onSelect(location)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onSelect(location);
              }
            }}
          >
            <title>{`${location.city}, ${location.state} — ${location.tooltip}`}</title>
            <circle r={active ? 14 : 11} className="guide-pin-halo" />
            <circle r={active ? 6 : 4.5} className="guide-pin-core" filter={active ? 'url(#pin-glow)' : undefined} />
            <text x="11" y="-9" className="guide-pin-index">{String(index + 1).padStart(2, '0')}</text>
          </g>
        );
      })}
    </svg>
  );
}

function OwnerGuideForm({ location, user, onSaved, onCancel }) {
  const [form, setForm] = useState(() => location ? {
    ...location,
    seasons_text: (location.seasons || []).join(', '),
    latitude: String(location.latitude ?? location.lat ?? ''),
    longitude: String(location.longitude ?? location.lon ?? ''),
    x_pct: String(location.x_pct ?? ''),
    y_pct: String(location.y_pct ?? ''),
    route_order: String(location.route_order ?? 1),
  } : {
    city: '', state: '', latitude: '', longitude: '', x_pct: '', y_pct: '', route_order: '1',
    seasons_text: '', episode: '', case_title: '', tooltip: '', hunter_note: '', city_facts: '', location_note: '', image_url: '',
  });
  const [imageFile, setImageFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const fields = useRef({});

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const save = async (event) => {
    event.preventDefault();
    if (!supabase) { setError('Supabase не подключён.'); return; }
    const city = cleanText(form.city, 80);
    const state = cleanText(form.state, 80);
    const lat = Number(form.latitude);
    const lon = Number(form.longitude);
    const x = Number(form.x_pct);
    const y = Number(form.y_pct);
    const order = Number.parseInt(form.route_order, 10);
    const seasons = [...new Set(cleanText(form.seasons_text, 60).split(',').map(Number).filter((value) => Number.isInteger(value) && value >= 1 && value <= 15))];
    const requiredText = ['episode', 'case_title', 'tooltip', 'hunter_note', 'city_facts'];

    if (!city || !state || !seasons.length || !Number.isFinite(lat) || lat < 24 || lat > 50 || !Number.isFinite(lon) || lon < -126 || lon > -65 || !Number.isFinite(x) || x < 0 || x > 100 || !Number.isFinite(y) || y < 0 || y > 100 || !Number.isInteger(order) || order < 1) {
      setError('Проверьте город, штат, сезоны, координаты и порядок маршрута.');
      return;
    }
    if (requiredText.some((key) => !cleanText(form[key], key === 'hunter_note' || key === 'city_facts' ? 4000 : 240))) {
      setError('Заполните эпизод, дело, подсказку, заметку охотника и справку.');
      return;
    }
    if (imageFile) {
      const validation = validateUpload(imageFile, { kind: 'image', maxBytes: 5 * 1024 * 1024 });
      if (validation) { setError(validation); return; }
    }

    setBusy(true); setError(''); setMessage('');
    try {
      const slug = cleanText(form.slug, 90) || slugify(`${city}-${state}`);
      let imageUrl = safePublicUrl(form.image_url);
      if (imageFile) {
        const ext = safeFileExtension(imageFile);
        const path = `${user.id}/guide/${slug}-${Date.now()}.${ext}`;
        const { error: uploadError } = await supabase.storage.from('media').upload(path, imageFile, { upsert: false, contentType: imageFile.type });
        if (uploadError) throw uploadError;
        imageUrl = supabase.storage.from('media').getPublicUrl(path).data.publicUrl;
      }
      const row = {
        slug, city, state,
        latitude: lat, longitude: lon, x_pct: x, y_pct: y, route_order: order,
        seasons,
        episode: cleanText(form.episode, 240),
        case_title: cleanText(form.case_title, 120),
        tooltip: cleanText(form.tooltip, 220),
        hunter_note: cleanText(form.hunter_note, 4000),
        city_facts: cleanText(form.city_facts, 2500),
        location_note: cleanText(form.location_note, 500),
        image_url: imageUrl || '/guide-preview.svg',
      };
      const query = location?.id
        ? supabase.from('guide_locations').update(row).eq('id', location.id)
        : supabase.from('guide_locations').upsert(row, { onConflict: 'slug' });
      const { error: saveError } = await query;
      if (saveError) throw saveError;
      setMessage('Точка сохранена.');
      await onSaved(slug);
    } catch (saveError) {
      setError(saveError.message || 'Не удалось сохранить точку.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="guide-owner-form" onSubmit={save}>
      <div className="guide-owner-form-head">
        <div><p className="guide-eyebrow">OWNER ARCHIVE</p><h3>{location ? 'Править точку маршрута' : 'Добавить точку'}</h3></div>
        <button type="button" className="guide-close-button" onClick={onCancel} aria-label="Закрыть форму">×</button>
      </div>
      <div className="guide-form-grid">
        <label><span>Город</span><input ref={(el) => { fields.current.city = el; }} value={form.city} onChange={(e) => update('city', e.target.value)} maxLength={80} required /></label>
        <label><span>Штат</span><input value={form.state} onChange={(e) => update('state', e.target.value)} maxLength={80} required /></label>
        <label><span>Широта</span><input type="number" step="0.0001" min="24" max="50" value={form.latitude} onChange={(e) => update('latitude', e.target.value)} required /></label>
        <label><span>Долгота</span><input type="number" step="0.0001" min="-126" max="-65" value={form.longitude} onChange={(e) => update('longitude', e.target.value)} required /></label>
        <label><span>X на карте (%)</span><input type="number" step="0.01" min="0" max="100" value={form.x_pct} onChange={(e) => update('x_pct', e.target.value)} required /></label>
        <label><span>Y на карте (%)</span><input type="number" step="0.01" min="0" max="100" value={form.y_pct} onChange={(e) => update('y_pct', e.target.value)} required /></label>
        <label><span>Сезоны через запятую</span><input value={form.seasons_text} onChange={(e) => update('seasons_text', e.target.value)} placeholder="1, 4, 9" maxLength={60} required /></label>
        <label><span>Порядок маршрута</span><input type="number" min="1" max="999" value={form.route_order} onChange={(e) => update('route_order', e.target.value)} required /></label>
        <label className="guide-form-wide"><span>Сезон / эпизод</span><input value={form.episode} onChange={(e) => update('episode', e.target.value)} maxLength={240} required /></label>
        <label className="guide-form-wide"><span>Дело</span><input value={form.case_title} onChange={(e) => update('case_title', e.target.value)} maxLength={120} required /></label>
        <label className="guide-form-wide"><span>Короткий tooltip</span><textarea value={form.tooltip} onChange={(e) => update('tooltip', e.target.value)} maxLength={220} rows={2} required /></label>
        <label className="guide-form-wide"><span>Заметка охотника</span><textarea value={form.hunter_note} onChange={(e) => update('hunter_note', e.target.value)} maxLength={4000} rows={5} required /></label>
        <label className="guide-form-wide"><span>Справка о городе</span><textarea value={form.city_facts} onChange={(e) => update('city_facts', e.target.value)} maxLength={2500} rows={4} required /></label>
        <label className="guide-form-wide"><span>Примечание о точности места</span><textarea value={form.location_note} onChange={(e) => update('location_note', e.target.value)} maxLength={500} rows={2} /></label>
        <label className="guide-form-wide"><span>Фото города (до 5 МБ)</span><input type="file" accept="image/png,image/jpeg,image/webp,image/avif" onChange={(e) => setImageFile(e.target.files?.[0] || null)} /></label>
      </div>
      {error ? <p className="guide-form-error" role="alert">{error}</p> : null}
      {message ? <p className="guide-form-success" role="status">{message}</p> : null}
      <div className="guide-form-actions">
        <button type="submit" className="guide-action primary" disabled={busy}>{busy ? 'Сохраняю…' : 'Сохранить точку'}</button>
        <button type="button" className="guide-action" onClick={onCancel}>Отмена</button>
      </div>
    </form>
  );
}

export function GuideSection({ isOwner, user }) {
  const [locations, setLocations] = useState(guideLocations);
  const [selectedSlug, setSelectedSlug] = useState(guideLocations[0]?.slug || '');
  const [hovered, setHovered] = useState(null);
  const [season, setSeason] = useState('all');
  const [loading, setLoading] = useState(!!supabase);
  const [dbAvailable, setDbAvailable] = useState(false);
  const [ownerForm, setOwnerForm] = useState(null);
  const [deleteMessage, setDeleteMessage] = useState('');
  const detailRef = useRef(null);

  const reload = async (selectSlug = selectedSlug) => {
    if (!supabase) { setLoading(false); return; }
    setLoading(true);
    try {
      const { data, error } = await supabase.from('guide_locations').select('id,slug,city,state,latitude,longitude,x_pct,y_pct,seasons,episode,case_title,route_order,tooltip,hunter_note,city_facts,location_note,image_url').order('route_order', { ascending: true });
      if (error) throw error;
      setDbAvailable(true);
      if (data?.length) {
        setLocations(data);
        setSelectedSlug(data.some((item) => item.slug === selectSlug) ? selectSlug : data[0].slug);
      } else {
        setLocations(guideLocations);
      }
    } catch {
      setDbAvailable(false);
      setLocations(guideLocations);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { reload(guideLocations[0]?.slug); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (season === 'all') return;
    const seasonLocations = locations.filter((item) => (item.seasons || []).includes(Number(season)));
    if (!seasonLocations.some((item) => item.slug === selectedSlug)) setSelectedSlug(seasonLocations[0]?.slug || '');
  }, [season, locations, selectedSlug]);

  const visibleLocations = useMemo(() => {
    const filtered = season === 'all'
      ? locations
      : locations.filter((item) => (item.seasons || []).includes(Number(season)));
    return [...filtered].sort((a, b) => Number(a.route_order) - Number(b.route_order));
  }, [locations, season]);
  const selected = locations.find((item) => item.slug === selectedSlug) || visibleLocations[0] || locations[0];

  const selectLocation = (location) => {
    setSelectedSlug(location.slug);
    setHovered(location);
    window.requestAnimationFrame(() => detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  const deleteLocation = async (location) => {
    if (!isOwner || !supabase || !location?.id) return;
    if (!window.confirm(`Удалить точку «${location.city}»?`)) return;
    const { error } = await supabase.from('guide_locations').delete().eq('id', location.id);
    if (error) { setDeleteMessage('Удаление не выполнено: проверьте доступ владельца.'); return; }
    const imagePath = publicStoragePath(location.image_url, 'media');
    const cleanup = imagePath ? await supabase.storage.from('media').remove([imagePath]) : { error: null };
    setOwnerForm(null);
    setDeleteMessage(cleanup.error ? 'Точка удалена; фото осталось в Storage.' : 'Точка и её загруженное фото удалены.');
    await reload();
  };

  const seasons = useMemo(() => [...new Set(locations.flatMap((item) => item.seasons || []))].sort((a, b) => a - b), [locations]);
  const preview = hovered || selected;
  const previewImage = safePublicUrl(preview?.image_url) || '/guide-preview.svg';

  return (
    <section className="content-section guide-section" id="guide" aria-labelledby="guide-title">
      <header className="guide-header">
        <div>
          <p className="section-kicker"><span className="k-line" aria-hidden="true" /><span>Архив маршрутов Винчестеров</span></p>
          <h2 className="section-title" id="guide-title">Путеводитель</h2>
          <p className="guide-intro">Карта реальных городов и вымышленных дел. Координаты отмечают географические привязки, не адреса съёмок.</p>
        </div>
        {isOwner ? <button type="button" className="guide-action primary" onClick={() => { setDeleteMessage(''); setOwnerForm({}); }}>+ Добавить точку</button> : null}
      </header>

      <div className="guide-filter-row" aria-label="Фильтр маршрута по сезонам">
        <button type="button" className={`guide-filter ${season === 'all' ? 'active' : ''}`} onClick={() => setSeason('all')}>Весь маршрут</button>
        {seasons.map((item) => <button key={item} type="button" className={`guide-filter ${season === String(item) ? 'active' : ''}`} onClick={() => setSeason(String(item))}>Сезон {item}</button>)}
      </div>

      <div className="guide-map-layout">
        <div className="guide-map-wrap">
          <UnitedStatesMap locations={visibleLocations} selectedSlug={selected?.slug} onSelect={selectLocation} onHover={setHovered} />
          <aside className="guide-preview-card" aria-live="polite">
            <img src={previewImage} alt="" loading="lazy" />
            <div className="guide-preview-copy">
              <span>{preview?.episode || 'Архив охотника'}</span>
              <strong>{preview ? `${preview.city}, ${preview.state}` : 'Выберите точку'}</strong>
              <p>{preview?.tooltip || 'Наведите на отметку или выберите город в списке.'}</p>
            </div>
          </aside>
          <div className="guide-map-legend"><span /> Остановки маршрута <i>·</i> Пунктир показывает порядок дел, не автодороги</div>
        </div>
      </div>

      <div className="guide-list-head">
        <div><p className="guide-eyebrow">FIELD INDEX</p><h3>Города и дела</h3></div>
        <span>{visibleLocations.length} точек</span>
      </div>
      <div className="guide-city-grid">
        {visibleLocations.map((location, index) => (
          <button key={location.slug} type="button" className={`guide-city-link ${selected?.slug === location.slug ? 'active' : ''}`} onClick={() => selectLocation(location)} onMouseEnter={() => setHovered(location)} onMouseLeave={() => setHovered(null)} onFocus={() => setHovered(location)} onBlur={() => setHovered(null)}>
            <span className="guide-city-index">{String(index + 1).padStart(2, '0')}</span>
            <span className="guide-city-copy"><strong>{location.city}, {location.state}</strong><small>{location.case_title} · {location.episode}</small></span>
            <span className="guide-city-dot" aria-hidden="true" />
          </button>
        ))}
      </div>

      {selected ? (
        <article className="guide-detail-card" id="guide-details" ref={detailRef}>
          <div className="guide-detail-image">
            <img src={safePublicUrl(selected.image_url) || '/guide-preview.svg'} alt={`Архивный вид: ${selected.city}, ${selected.state}`} loading="lazy" />
            <span className="guide-detail-stamp">CASE FILE · {String(selected.route_order).padStart(2, '0')}</span>
          </div>
          <div className="guide-detail-copy">
            <p className="guide-eyebrow">{selected.episode}</p>
            <h3>{selected.city}<span>, {selected.state}</span></h3>
            <p className="guide-case-title">{selected.case_title}</p>
            <h4>Заметка из журнала охотника</h4>
            <p>{selected.hunter_note}</p>
            <h4>Город вне легенды</h4>
            <p>{selected.city_facts}</p>
            {selected.location_note ? <p className="guide-location-note">{selected.location_note}</p> : null}
            {isOwner && selected.id ? <div className="guide-detail-actions"><button type="button" className="guide-action" onClick={() => setOwnerForm(selected)}>Редактировать</button><button type="button" className="guide-action danger" onClick={() => deleteLocation(selected)}>Удалить</button></div> : null}
          </div>
        </article>
      ) : <p className="panel-text">В этом сезоне нет точек маршрута.</p>}

      {loading ? <p className="guide-data-status" role="status">Сверяю архив с базой…</p> : !dbAvailable ? <p className="guide-data-status" role="status">Показан встроенный архив. Подключите миграцию, чтобы сохранять правки владельца.</p> : null}
      {deleteMessage ? <p className="guide-data-status" role="status">{deleteMessage}</p> : null}
      {isOwner && ownerForm !== null ? <OwnerGuideForm location={ownerForm?.id ? ownerForm : null} user={user} onSaved={async (slug) => { await reload(slug); setSelectedSlug(slug); setOwnerForm(null); }} onCancel={() => setOwnerForm(null)} /> : null}
    </section>
  );
}
