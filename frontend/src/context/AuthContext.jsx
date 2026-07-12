import { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '../api/supabaseClient';
import { api } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [employee, setEmployee] = useState(null);
  const [loading, setLoading] = useState(true);

  async function loadProfile(session) {
    try {
      // Use the session passed in from onAuthStateChange when available,
      // otherwise fall back to getSession() for the initial mount.
      let activeSession = session;
      if (!activeSession) {
        const { data } = await supabase.auth.getSession();
        activeSession = data?.session;
      }
      if (!activeSession?.access_token) {
        setEmployee(null);
        return;
      }
      const { employee } = await api.get('/auth/me');
      setEmployee(employee);
    } catch {
      setEmployee(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // onAuthStateChange fires synchronously with the current session on mount,
    // so we let it drive the initial load instead of calling loadProfile() twice.
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      loadProfile(session);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  async function login(email, password) {
    const { session } = await api.post('/auth/login', { email, password }, { auth: false });
    await supabase.auth.setSession({ access_token: session.access_token, refresh_token: session.refresh_token });
    // setSession triggers onAuthStateChange → loadProfile automatically
  }

  async function signup(payload) {
    await api.post('/auth/signup', payload, { auth: false });
    await login(payload.email, payload.password);
  }

  async function logout() {
    await supabase.auth.signOut();
    setEmployee(null);
  }

  return (
    <AuthContext.Provider value={{ employee, loading, login, signup, logout, refresh: () => loadProfile() }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
