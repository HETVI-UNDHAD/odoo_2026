import { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '../api/supabaseClient';
import { api } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [employee, setEmployee] = useState(null);
  const [loading, setLoading] = useState(true);

  async function loadProfile() {
    try {
      const { data } = await supabase.auth.getSession();
      if (!data?.session) {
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
    loadProfile();
    const { data: sub } = supabase.auth.onAuthStateChange(() => loadProfile());
    return () => sub.subscription.unsubscribe();
  }, []);

  async function login(email, password) {
    const { session, employee } = await api.post('/auth/login', { email, password });
    await supabase.auth.setSession({ access_token: session.access_token, refresh_token: session.refresh_token });
    setEmployee(employee);
  }

  async function signup(payload) {
    await api.post('/auth/signup', payload);
    await login(payload.email, payload.password);
  }

  async function logout() {
    await supabase.auth.signOut();
    setEmployee(null);
  }

  return (
    <AuthContext.Provider value={{ employee, loading, login, signup, logout, refresh: loadProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
