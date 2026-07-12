import { supabase } from './supabaseClient';

const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api';

async function request(path, { method = 'GET', body, auth = true } = {}) {
  const headers = { 'Content-Type': 'application/json' };

  if (auth) {
    const { data } = await supabase.auth.getSession();
    const token = data?.session?.access_token;
    if (!token) throw new Error('Not authenticated');
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(json.message || json.error || 'Request failed');
    err.status = res.status;
    err.payload = json;
    throw err;
  }
  return json;
}

export const api = {
  get:   (path, opts)       => request(path, { ...opts }),
  post:  (path, body, opts) => request(path, { method: 'POST',   body, ...opts }),
  put:   (path, body, opts) => request(path, { method: 'PUT',    body, ...opts }),
  patch: (path, body, opts) => request(path, { method: 'PATCH',  body, ...opts }),
  del:   (path, opts)       => request(path, { method: 'DELETE', ...opts }),
};
