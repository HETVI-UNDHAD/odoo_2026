import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const { login, signup } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const update = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (mode === 'login') {
        await login(form.email, form.password);
      } else {
        await signup({ name: form.name, email: form.email, password: form.password });
      }
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center">
      <form onSubmit={submit} className="card w-full max-w-sm space-y-4">
        <div className="flex flex-col items-center gap-2 mb-2">
          <div className="w-12 h-12 rounded-full border border-border flex items-center justify-center text-accent font-bold">AF</div>
          <h1 className="text-lg font-semibold">AssetFlow — {mode === 'login' ? 'Login' : 'Create Account'}</h1>
        </div>

        {mode === 'signup' && (
          <div>
            <label className="label">Name</label>
            <input className="input" value={form.name} onChange={update('name')} required />
          </div>
        )}

        <div>
          <label className="label">Email</label>
          <input className="input" type="email" placeholder="name@company.com" value={form.email} onChange={update('email')} required />
        </div>
        <div>
          <label className="label">Password</label>
          <input className="input" type="password" value={form.password} onChange={update('password')} required minLength={6} />
        </div>

        {error && <div className="text-sm text-red-400">{error}</div>}

        <button className="btn-primary w-full" disabled={busy} type="submit">
          {busy ? 'Please wait…' : mode === 'login' ? 'Login' : 'Create Account'}
        </button>

        <div className="text-xs text-slate-500 border-t border-border pt-3">
          {mode === 'login' ? (
            <>
              New here?{' '}
              <button type="button" className="text-accent" onClick={() => setMode('signup')}>
                Sign up creates an Employee account — admin roles assigned later.
              </button>
            </>
          ) : (
            <button type="button" className="text-accent" onClick={() => setMode('login')}>
              Already have an account? Log in
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
