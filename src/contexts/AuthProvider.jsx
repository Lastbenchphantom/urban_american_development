import { useEffect, useMemo, useState } from 'react';
import { getSupabase, isSupabaseConfigured } from '../lib/supabase.js';
import { AuthContext } from './AuthContext.js';

export function AuthProvider({ children }) {
  const [state, setState] = useState({
    session: null, user: null, profile: null, loading: true, error: null,
  });
  const client = getSupabase();

  useEffect(() => {
    if (!client) {
      Promise.resolve().then(() => setState({
        session: null, user: null, profile: null, loading: false,
        error: { message: 'Supabase is not configured.' },
      }));
      return undefined;
    }

    let active = true;
    const syncSession = async (session) => {
      if (!session?.user) {
        if (active) setState({ session: null, user: null, profile: null, loading: false, error: null });
        return;
      }
      if (active) setState((current) => ({ ...current, session, user: session.user, loading: true, error: null }));
      const { data, error } = await client
        .from('profiles')
        .select('id,email,full_name,role,is_active')
        .eq('id', session.user.id)
        .maybeSingle();
      if (active) setState({
        session, user: session.user, profile: data || null, loading: false,
        error: error ? { message: error.message } : null,
      });
    };

    client.auth.getSession().then(({ data }) => syncSession(data.session)).catch((error) => {
      if (active) setState({ session: null, user: null, profile: null, loading: false, error: { message: error.message } });
    });

    const { data: authListener } = client.auth.onAuthStateChange((_event, session) => {
      Promise.resolve().then(() => syncSession(session));
    });

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, [client]);

  const value = useMemo(() => ({
    ...state,
    configured: isSupabaseConfigured(),
    signIn: async (email, password) => {
      if (!client) return { error: new Error('Supabase is not configured.') };
      const result = await client.auth.signInWithPassword({ email, password });
      return { error: result.error };
    },
    signOut: async () => {
      if (!client) return { error: null };
      const result = await client.auth.signOut();
      return { error: result.error };
    },
  }), [state, client]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
