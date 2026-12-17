import { useMemo, useState } from 'react';
import { supabase } from './lib/supabase.js';
import { cleanText, parseTags, publicStoragePath, safeFileExtension, safePublicUrl, slugify, validateUpload } from './lib/contentValidation.js';

const MUSIC_STATUSES = [
  ['release', 'Релиз'], ['demo', 'Демо'], ['development', 'В разработке'], ['placeholder', 'Заглушка'],
];
const GAME_STATUSES = [
  ['development', 'В разработке'], ['release', 'Релиз'], ['demo', 'Демо'],
];

function emptyForm(kind) {
  return kind === 'music'
    ? { title: '', artist: '', note: '', status: 'development', tagsText: '', audio_url: '', cover_url: '', sort_order: '100' }
    : { title: '', description: '', status: 'development', genre: '', tagsText: '', cover_url: '', launch_url: '', download_url: '', details_url: '', package_url: '', sort_order: '100' };
}

export function OwnerCatalogManager({ kind, items = [], user, isOwner, onReload }) {
  const [form, setForm] = useState(() => emptyForm(kind));
  const [editingId, setEditingId] = useState(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [files, setFiles] = useState({});
  const config = useMemo(() => kind === 'music'
    ? { table: 'music_items', bucket: 'music', label: 'музыку', fields: MUSIC_STATUSES }
    : { table: 'game_items', bucket: 'games', label: 'игру', fields: GAME_STATUSES }, [kind]);

  const patch = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const beginCreate = () => {
    setForm(emptyForm(kind)); setEditingId(null); setFiles({}); setError(''); setStatusMessage(''); setOpen(true);
  };

  const beginEdit = (item) => {
    setForm({ ...emptyForm(kind), ...item, tagsText: (item.tags || []).join(', '), sort_order: String(item.sort_order ?? 100) });
    setEditingId(item.id); setFiles({}); setError(''); setStatusMessage(''); setOpen(true);
  };

  const upload = async (field, file) => {
    if (!user || !supabase || !file) return;
    const kindForValidation = field === 'cover_url' ? 'image' : field === 'audio_url' ? 'audio' : 'archive';
    const maxBytes = field === 'package_url' ? 100 * 1024 * 1024 : field === 'audio_url' ? 25 * 1024 * 1024 : 5 * 1024 * 1024;
    const validation = validateUpload(file, { kind: kindForValidation, maxBytes });
    if (validation) { setError(validation); return; }
    const bucket = field === 'cover_url' ? 'media' : field === 'audio_url' ? 'music' : 'games';
    const folder = `${user.id}/${slugify(form.title) || 'draft'}`;
    const fileName = `${Date.now()}.${safeFileExtension(file)}`;
    setBusy(true); setError(''); setStatusMessage('');
    try {
      const { error: uploadError } = await supabase.storage.from(bucket).upload(`${folder}/${fileName}`, file, { upsert: false, contentType: file.type });
      if (uploadError) throw uploadError;
      const url = supabase.storage.from(bucket).getPublicUrl(`${folder}/${fileName}`).data.publicUrl;
      patch(field, url);
      setStatusMessage('Файл загружен. Сохраните карточку.');
    } catch (uploadError) {
      setError(uploadError.message || 'Не удалось загрузить файл.');
    } finally {
      setBusy(false);
    }
  };

  const save = async (event) => {
    event.preventDefault();
    if (!isOwner || !supabase) { setError('Нужен вход владельца.'); return; }
    const title = cleanText(form.title, 100);
    const slug = slugify(form.slug || title);
    const sortOrder = Number.parseInt(form.sort_order, 10);
    if (!title || !slug || !Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 9999) {
      setError('Название и порядок карточки обязательны.');
      return;
    }
    const row = kind === 'music'
      ? {
          slug, title, artist: cleanText(form.artist, 100), note: cleanText(form.note, 240),
          status: MUSIC_STATUSES.some(([value]) => value === form.status) ? form.status : 'development',
          tags: parseTags(form.tagsText), audio_url: safePublicUrl(form.audio_url), cover_url: safePublicUrl(form.cover_url),
          sort_order: sortOrder, is_placeholder: form.status === 'placeholder' || !safePublicUrl(form.audio_url),
        }
      : {
          slug, title, description: cleanText(form.description, 2500),
          status: GAME_STATUSES.some(([value]) => value === form.status) ? form.status : 'development',
          genre: cleanText(form.genre, 80), tags: parseTags(form.tagsText), cover_url: safePublicUrl(form.cover_url),
          launch_url: safePublicUrl(form.launch_url), download_url: safePublicUrl(form.download_url),
          details_url: safePublicUrl(form.details_url), package_url: safePublicUrl(form.package_url), sort_order: sortOrder,
        };
    if (kind === 'music' && !row.artist) { setError('Укажите исполнителя.'); return; }
    if (kind === 'games' && !row.description) { setError('Добавьте описание проекта.'); return; }

    setBusy(true); setError(''); setStatusMessage('');
    try {
      const query = editingId
        ? supabase.from(config.table).update(row).eq('id', editingId)
        : supabase.from(config.table).insert(row);
      const { error: saveError } = await query;
      if (saveError) throw saveError;
      setStatusMessage('Карточка сохранена.');
      setOpen(false);
      await onReload?.();
    } catch (saveError) {
      setError(saveError.message || 'Не удалось сохранить карточку.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (item) => {
    if (!isOwner || !supabase || !item?.id) return;
    if (!window.confirm(`Удалить «${item.title}»?`)) return;
    setBusy(true); setError(''); setStatusMessage('');
    try {
      const { error: deleteError } = await supabase.from(config.table).delete().eq('id', item.id);
      if (deleteError) throw deleteError;
      const assets = kind === 'music'
        ? [['music', item.audio_url], ['media', item.cover_url]]
        : [['media', item.cover_url], ['games', item.package_url]];
      let cleanupFailed = false;
      for (const [bucket, url] of assets) {
        const objectPath = publicStoragePath(url, bucket);
        if (!objectPath) continue;
        const { error: removeError } = await supabase.storage.from(bucket).remove([objectPath]);
        if (removeError) cleanupFailed = true;
      }
      setStatusMessage(cleanupFailed ? 'Карточка удалена; часть файлов нужно удалить в Storage вручную.' : 'Карточка и её загруженные файлы удалены.');
      if (editingId === item.id) setOpen(false);
      await onReload?.();
    } catch (deleteError) {
      setError(deleteError.message || 'Не удалось удалить карточку.');
    } finally {
      setBusy(false);
    }
  };

  const beginFile = (field) => (event) => {
    const file = event.target.files?.[0] || null;
    event.target.value = '';
    if (file) upload(field, file);
  };

  return (
    <section className="owner-catalog-panel" aria-labelledby={`${kind}-owner-title`}>
      <div className="owner-catalog-head">
        <div><p className="guide-eyebrow">OWNER TOOLS</p><h3 id={`${kind}-owner-title`}>Управление: {config.label}</h3></div>
        <button type="button" className="guide-action primary" onClick={beginCreate}>+ Добавить</button>
      </div>
      <p className="owner-catalog-help">Изменения дополнительно проверяет RLS Supabase. Файлы принимаются только в разрешённых форматах и размерах.</p>
      {statusMessage ? <p className="guide-form-success" role="status">{statusMessage}</p> : null}

      {open && (
        <form className="catalog-owner-form" onSubmit={save}>
          <div className="guide-form-grid">
            <label><span>Название</span><input value={form.title || ''} onChange={(e) => patch('title', e.target.value)} maxLength={100} required /></label>
            {kind === 'music' ? <label><span>Исполнитель</span><input value={form.artist || ''} onChange={(e) => patch('artist', e.target.value)} maxLength={100} required /></label> : <label><span>Жанр</span><input value={form.genre || ''} onChange={(e) => patch('genre', e.target.value)} maxLength={80} /></label>}
            <label><span>Статус</span><select value={form.status || 'development'} onChange={(e) => patch('status', e.target.value)}>{config.fields.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <label><span>Теги через запятую</span><input value={form.tagsText || ''} onChange={(e) => patch('tagsText', e.target.value)} maxLength={300} /></label>
            <label><span>Порядок</span><input type="number" min="0" max="9999" value={form.sort_order} onChange={(e) => patch('sort_order', e.target.value)} /></label>
            <label className="guide-form-wide"><span>{kind === 'music' ? 'Заметка в плеере' : 'Описание проекта'}</span><textarea value={kind === 'music' ? form.note || '' : form.description || ''} onChange={(e) => patch(kind === 'music' ? 'note' : 'description', e.target.value)} maxLength={kind === 'music' ? 240 : 2500} rows={kind === 'music' ? 2 : 4} /></label>
            <label><span>Обложка (PNG/JPG/WebP, до 5 МБ)</span><input type="file" accept="image/png,image/jpeg,image/webp,image/avif" onChange={beginFile('cover_url')} /></label>
            {kind === 'music' ? <label><span>Аудио (до 25 МБ)</span><input type="file" accept="audio/mpeg,audio/mp4,audio/ogg,audio/wav,audio/webm,audio/aac,audio/flac" onChange={beginFile('audio_url')} /></label> : null}
            {kind === 'games' ? <label><span>Файл игры / архив (до 100 МБ)</span><input type="file" accept=".zip,.7z,.rar,.tar,.gz,application/zip,application/x-7z-compressed,application/x-rar-compressed" onChange={beginFile('package_url')} /></label> : null}
            {kind === 'games' ? <>
              <label><span>Ссылка запуска</span><input type="url" value={form.launch_url || ''} onChange={(e) => patch('launch_url', e.target.value)} maxLength={2048} /></label>
              <label><span>Ссылка скачивания</span><input type="url" value={form.download_url || ''} onChange={(e) => patch('download_url', e.target.value)} maxLength={2048} /></label>
              <label className="guide-form-wide"><span>Ссылка подробностей</span><input type="url" value={form.details_url || ''} onChange={(e) => patch('details_url', e.target.value)} maxLength={2048} /></label>
            </> : null}
          </div>
          {error ? <p className="guide-form-error" role="alert">{error}</p> : null}
          <div className="guide-form-actions">
            <button type="submit" className="guide-action primary" disabled={busy}>{busy ? 'Сохраняю…' : 'Сохранить'}</button>
            <button type="button" className="guide-action" onClick={() => setOpen(false)}>Отмена</button>
          </div>
        </form>
      )}

      <div className="owner-catalog-items">
        {items.length ? items.map((item) => (
          <article className="owner-catalog-item" key={item.id || item.slug}>
            <div><strong>{item.title}</strong><span>{item.status} · {(item.tags || []).join(', ') || 'без тегов'}</span></div>
            {item.id ? <div className="owner-catalog-actions"><button type="button" className="guide-action" onClick={() => beginEdit(item)}>Изменить</button><button type="button" className="guide-action danger" onClick={() => remove(item)} disabled={busy}>Удалить</button></div> : null}
          </article>
        )) : <p className="panel-text">Каталог пока пуст. Добавьте первую карточку.</p>}
      </div>
    </section>
  );
}
