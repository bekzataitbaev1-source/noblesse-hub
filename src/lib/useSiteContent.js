import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from './supabase.js';
import { defaultSiteContent, getContent } from './siteContent.js';

export function useSiteContent() {
  const [content, setContent] = useState(defaultSiteContent);
  const [loading, setLoading] = useState(!!supabase);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!supabase) { setLoading(false); return; }
    setLoading(true);
    const { data, error: err } = await supabase.from('site_content').select('key,value');
    if (err) {
      // table may not exist yet; keep defaults
      setError('');
      setLoading(false);
      return;
    }
    const map = { ...defaultSiteContent };
    (data || []).forEach((row) => {
      if (row && typeof row.key === 'string' && typeof row.value === 'string') map[row.key] = row.value;
    });
    setContent(map);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const save = useCallback(async (patch) => {
    if (!supabase) return { error: { message: 'Supabase не подключён.' } };
    setSaving(true); setError('');
    const rows = Object.entries(patch).map(([key, value]) => ({ key, value: String(value ?? '') }));
    const { error: err } = await supabase.from('site_content').upsert(rows, { onConflict: 'key' });
    if (err) {
      setError(err.message);
      setSaving(false);
      return { error: err };
    }
    setContent((prev) => ({ ...prev, ...patch }));
    setSaving(false);
    return { error: null };
  }, []);

  const t = useCallback((key) => getContent(content, key), [content]);

  return useMemo(() => ({ content, t, loading, saving, error, setError, reload: load, save }), [content, t, loading, saving, error, load, save]);
}
