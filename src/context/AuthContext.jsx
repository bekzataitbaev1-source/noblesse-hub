import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { supabase, supabaseConfigured } from '../lib/supabase.js';
import { profileFromUser } from '../lib/profile.js';

const AuthCtx = createContext(null);

const OWNER_GITHUB_ID = '254833530';
const OWNER_GITHUB_LOGIN = 'bekzataitbaev1-source';

const isOwnerIdentity = (user) => {
  const meta = user.user_metadata || {};
  const appMeta = user.app_metadata || {};
  const identities = Array.isArray(user.identities) ? user.identities : [];
  const provider = String(appMeta.provider || '').toLowerCase();
  const githubIdentity = identities.find(
    (item) => String(item.provider || '').toLowerCase() === 'github'
  );
  const githubId = String(githubIdentity?.id || '');
  const login = String(
    meta.user_name || meta.login || meta.preferred_username || ''
  ).toLowerCase();

  return (
    githubId === OWNER_GITHUB_ID ||
    (provider === 'github' && login === OWNER_GITHUB_LOGIN)
  );
};

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(supabaseConfigured);
  const [error, setError] = useState('');
  const [isOwner, setIsOwner] = useState(false);

  async function ensureProfile(user) {
    if (!supabase || !user) return null;
    const base = profileFromUser(user);
    const localFallback = { ...base, localOnly: true };

    try {
      const { data, error: selectError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();
      if (selectError) {
        setProfile(localFallback);
        return localFallback;
      }
      if (data) {
        setProfile(data);
        return data;
      }

      const insertableProfile = { ...base };
      delete insertableProfile.username_changed;
      const { data: inserted } = await supabase.from('profiles').insert(insertableProfile).select('*').single();
      if (inserted) {
        setProfile(inserted);
        return inserted;
      }

      const { data: retry } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();
      if (retry) {
        setProfile(retry);
        return retry;
      }
    } catch {
      // Keep authenticated UI usable when profile storage is unavailable.
    }

    setProfile(localFallback);
    return localFallback;
  }

  async function loadOwner(user) {
    if (!user) { setIsOwner(false); return false; }
    let dbOwner = false;
    if (supabase) {
      try {
        const { data, error: err } = await supabase
          .from('site_owners')
          .select('user_id')
          .eq('user_id', user.id)
          .maybeSingle();
        dbOwner = !err && !!data;
      } catch {
        dbOwner = false;
      }
    }
    const ok = dbOwner || isOwnerIdentity(user);
    setIsOwner(ok);
    return ok;
  }

  useEffect(() => {
    if (!supabaseConfigured || !supabase) { setLoading(false); return; }
    let alive = true;
    (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (!alive) return;
        setSession(data.session || null);
        if (data.session?.user) {
          await ensureProfile(data.session.user);
          await loadOwner(data.session.user);
        }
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
        await loadOwner(sess.user);
      } else {
        setProfile(null);
        setIsOwner(false);
      }
      setLoading(false);
    });
    return () => { alive = false; sub?.subscription?.unsubscribe?.(); };
  }, []);

  const signInWithProvider = async (provider) => {
    setError('');
    if (!supabase) { setError('Supabase не подключён.'); return { error: { message: 'Supabase не подключён.' } }; }
    const { error: err } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: window.location.origin },
    });
    if (err) setError(err.message);
    return { error: err || null };
  };

  const signInGoogle = () => signInWithProvider('google');
  const signInGithub = () => signInWithProvider('github');

  const signInWithEmail = async (email, password) => {
    setError('');
    if (!supabase) { const msg = 'Supabase не подключён.'; setError(msg); return { error: { message: msg } }; }
    const { data, error: err } = await supabase.auth.signInWithPassword({ email, password });
    if (err) setError(err.message);
    return { data, error: err || null };
  };

  const signUpWithEmail = async (email, password) => {
    setError('');
    if (!supabase) { const msg = 'Supabase не подключён.'; setError(msg); return { error: { message: msg } }; }
    const { data, error: err } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: window.location.origin },
    });
    if (err) setError(err.message);
    return { data, error: err || null };
  };

  const signOut = async () => {
    setError('');
    if (!supabase) return;
    await supabase.auth.signOut();
    setProfile(null);
    setSession(null);
    setIsOwner(false);
  };

  const refreshProfile = async () => {
    if (!supabase || !session?.user) return null;
    try {
      const { data, error: err } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .maybeSingle();
      if (!err && data) {
        setProfile(data);
        return data;
      }
    } catch {
      // Keep using the local profile fallback below.
    }
    const localFallback = { ...profileFromUser(session.user), localOnly: true };
    setProfile(localFallback);
    return localFallback;
  };

  const value = useMemo(() => ({
    supabaseConfigured,
    session,
    user: session?.user || null,
    profile,
    loading,
    error,
    isOwner,
    setError,
    signInGoogle,
    signInGithub,
    signInWithProvider,
    signInWithEmail,
    signUpWithEmail,
    signOut,
    refreshProfile,
    setProfile,
  }), [session, profile, loading, error, isOwner]);

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export function useAuth() {
  return useContext(AuthCtx);
}
