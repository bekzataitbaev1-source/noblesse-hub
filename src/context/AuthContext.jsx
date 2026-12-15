import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { supabase, supabaseConfigured } from '../lib/supabase.js';
import { profileFromUser } from '../lib/profile.js';

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(supabaseConfigured);
  const [error, setError] = useState('');

  async function ensureProfile(user) {
    if (!supabase || !user) return null;
    const base = profileFromUser(user);
    let { data, error: selErr } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
    if (selErr) throw selErr;
    if (!data) {
      const { data: ins, error: insErr } = await supabase.from('profiles').insert(base).select('*').single();
      if (insErr) {
        const { data: again } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
        data = again || null;
        if (!data) throw insErr;
      } else {
        data = ins;
      }
    }
    setProfile(data);
    return data;
  }

  useEffect(() => {
    if (!supabaseConfigured || !supabase) { setLoading(false); return; }
    let alive = true;
    (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (!alive) return;
        setSession(data.session || null);
        if (data.session?.user) await ensureProfile(data.session.user);
      } catch (e) {
        if (!alive) return;
        setError(e.message || 'Auth error');
      } finally {
        if (alive) setLoading(false);
      }
    })();
    const { data: sub } = supabase.auth.onAuthStateChange(async (_event, sess) => {
      setSession(sess || null);
      if (sess?.user) {
        try { await ensureProfile(sess.user); } catch (e) { setError(e.message || 'Profile error'); }
      } else {
        setProfile(null);
      }
      setLoading(false);
    });
    return () => { alive = false; sub?.subscription?.unsubscribe?.(); };
  }, []);

  const signInGoogle = async () => {
    setError('');
    if (!supabase) { setError('Supabase не подключён.'); return; }
    const { error: err } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    });
    if (err) setError(err.message);
  };

  const signOut = async () => {
    setError('');
    if (!supabase) return;
    await supabase.auth.signOut();
    setProfile(null);
    setSession(null);
  };

  const refreshProfile = async () => {
    if (!supabase || !session?.user) return null;
    const { data, error: err } = await supabase.from('profiles').select('*').eq('id', session.user.id).maybeSingle();
    if (err) { setError(err.message); return null; }
    setProfile(data);
    return data;
  };

  const value = useMemo(() => ({
    supabaseConfigured,
    session,
    user: session?.user || null,
    profile,
    loading,
    error,
    setError,
    signInGoogle,
    signOut,
    refreshProfile,
    setProfile,
  }), [session, profile, loading, error]);

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export function useAuth() {
  return useContext(AuthCtx);
}
