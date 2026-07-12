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
  const [showPw, setShowPw] = useState(false);

  const update = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      if (mode === 'login') await login(form.email, form.password);
      else await signup({ name: form.name, email: form.email, password: form.password });
      navigate('/');
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return (
    <div className="min-h-screen flex bg-[#F8FAFC]">

      {/* ── Left green panel (desktop) ── */}
      <div className="hidden lg:flex flex-col justify-between w-[460px] shrink-0 p-12 text-white"
        style={{ background: 'linear-gradient(145deg,#16A34A,#166534)' }}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z"/>
            </svg>
          </div>
          <span className="font-bold text-lg tracking-tight">AssetFlow</span>
        </div>
        <div>
          <h2 className="text-4xl font-bold leading-tight mb-4">Enterprise Asset<br/>Management</h2>
          <p className="text-white/70 text-base leading-relaxed mb-8">
            Track, allocate, and manage all your organizational assets in one unified platform.
          </p>
          <div className="space-y-3">
            {['Real-time asset tracking','Smart allocation & transfers','Maintenance workflows','Audit & compliance'].map(f => (
              <div key={f} className="flex items-center gap-3 text-sm text-white/80">
                <div className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg>
                </div>
                {f}
              </div>
            ))}
          </div>
        </div>
        <p className="text-white/40 text-xs">© {new Date().getFullYear()} AssetFlow ERP. All rights reserved.</p>
      </div>

      {/* ── Right form panel ── */}
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-[400px]">

          {/* Mobile logo */}
          <div className="flex items-center gap-2 mb-8 lg:hidden">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center"
              style={{ background: 'linear-gradient(135deg,#16A34A,#15803D)' }}>
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z"/>
              </svg>
            </div>
            <span className="font-bold text-[#111827] text-lg">AssetFlow</span>
          </div>

          <h1 className="text-2xl font-bold text-[#111827] mb-1">
            {mode === 'login' ? 'Welcome back' : 'Create account'}
          </h1>
          <p className="text-sm text-[#6B7280] mb-8">
            {mode === 'login' ? 'Sign in to your AssetFlow account' : 'Get started with AssetFlow ERP'}
          </p>

          <form onSubmit={submit} className="space-y-5">
            {mode === 'signup' && (
              <div>
                <label style={{ display:'block', fontSize:13, fontWeight:600, color:'#6B7280', letterSpacing:'0.05em', marginBottom:8 }}>Full Name</label>
                <div className="relative">
                  <span className="absolute top-1/2 -translate-y-1/2 pointer-events-none" style={{ left:16, color:'#9CA3AF' }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                  </span>
                  <input
                    style={{ width:'100%', height:52, background:'#fff', border:'1.5px solid #E5E7EB', borderRadius:12, paddingLeft:48, paddingRight:16, fontSize:15, fontFamily:'Inter,sans-serif', color:'#111827', outline:'none', boxSizing:'border-box' }}
                    placeholder="John Smith" value={form.name} onChange={update('name')} required
                    onFocus={e => { e.target.style.borderColor='#16A34A'; e.target.style.boxShadow='0 0 0 4px rgba(22,163,74,0.12)'; }}
                    onBlur={e  => { e.target.style.borderColor='#E5E7EB'; e.target.style.boxShadow='none'; }}
                  />
                </div>
              </div>
            )}

            <div>
              <label style={{ display:'block', fontSize:13, fontWeight:600, color:'#6B7280', letterSpacing:'0.05em', marginBottom:8 }}>Email Address</label>
              <div className="relative">
                <span className="absolute top-1/2 -translate-y-1/2 pointer-events-none" style={{ left:16, color:'#9CA3AF' }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
                </span>
                <input
                  type="email"
                  style={{ width:'100%', height:52, background:'#fff', border:'1.5px solid #E5E7EB', borderRadius:12, paddingLeft:48, paddingRight:16, fontSize:15, fontFamily:'Inter,sans-serif', color:'#111827', outline:'none', boxSizing:'border-box' }}
                  placeholder="name@company.com" value={form.email} onChange={update('email')} required
                  onFocus={e => { e.target.style.borderColor='#16A34A'; e.target.style.boxShadow='0 0 0 4px rgba(22,163,74,0.12)'; }}
                  onBlur={e  => { e.target.style.borderColor='#E5E7EB'; e.target.style.boxShadow='none'; }}
                />
              </div>
            </div>

            <div>
              <label style={{ display:'block', fontSize:13, fontWeight:600, color:'#6B7280', letterSpacing:'0.05em', marginBottom:8 }}>Password</label>
              <div className="relative">
                <span className="absolute top-1/2 -translate-y-1/2 pointer-events-none" style={{ left:16, color:'#9CA3AF' }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg>
                </span>
                <input
                  type={showPw ? 'text' : 'password'}
                  style={{ width:'100%', height:52, background:'#fff', border:'1.5px solid #E5E7EB', borderRadius:12, paddingLeft:48, paddingRight:48, fontSize:15, fontFamily:'Inter,sans-serif', color:'#111827', outline:'none', boxSizing:'border-box' }}
                  placeholder="Enter your password" value={form.password} onChange={update('password')} required minLength={6}
                  onFocus={e => { e.target.style.borderColor='#16A34A'; e.target.style.boxShadow='0 0 0 4px rgba(22,163,74,0.12)'; }}
                  onBlur={e  => { e.target.style.borderColor='#E5E7EB'; e.target.style.boxShadow='none'; }}
                />
                <button type="button" aria-label={showPw ? 'Hide password' : 'Show password'}
                  style={{ position:'absolute', right:16, top:'50%', transform:'translateY(-50%)', background:'none', border:'none', cursor:'pointer', color:'#9CA3AF', padding:0, display:'flex' }}
                  onClick={() => setShowPw(s => !s)}>
                  {showPw
                    ? <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                    : <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                  }
                </button>
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-2 text-sm bg-red-50 border border-red-200 rounded-xl px-4 py-3" style={{ color:'#DC2626' }}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="shrink-0"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                {error}
              </div>
            )}

            <button
              type="submit" disabled={busy}
              style={{ marginTop:8, width:'100%', height:52, background:'linear-gradient(135deg,#16A34A,#15803D)', color:'#fff', fontWeight:600, fontSize:15, borderRadius:12, border:'none', cursor:busy?'not-allowed':'pointer', boxShadow:'0 4px 14px rgba(22,163,74,0.30)', transition:'all 0.18s ease', display:'flex', alignItems:'center', justifyContent:'center', gap:8, fontFamily:'Inter,sans-serif', opacity:busy?0.7:1 }}
              onMouseEnter={e => { if(!busy){ e.currentTarget.style.background='linear-gradient(135deg,#15803D,#166534)'; e.currentTarget.style.transform='translateY(-1px)'; e.currentTarget.style.boxShadow='0 6px 20px rgba(22,163,74,0.40)'; }}}
              onMouseLeave={e => { e.currentTarget.style.background='linear-gradient(135deg,#16A34A,#15803D)'; e.currentTarget.style.transform='translateY(0)'; e.currentTarget.style.boxShadow='0 4px 14px rgba(22,163,74,0.30)'; }}
            >
              {busy
                ? <><svg className="animate-spin" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 12a9 9 0 11-6.219-8.56"/></svg>Please wait…</>
                : mode === 'login' ? 'Sign In' : 'Create Account'
              }
            </button>
          </form>

          <div className="mt-6 text-center text-sm" style={{ color:'#6B7280' }}>
            {mode === 'login' ? (
              <>Don't have an account?{' '}
                <button type="button" className="font-semibold hover:underline" style={{ color:'#16A34A', background:'none', border:'none', cursor:'pointer' }} onClick={() => setMode('signup')}>Sign up</button>
              </>
            ) : (
              <>Already have an account?{' '}
                <button type="button" className="font-semibold hover:underline" style={{ color:'#16A34A', background:'none', border:'none', cursor:'pointer' }} onClick={() => setMode('login')}>Sign in</button>
              </>
            )}
          </div>
          {mode === 'signup' && (
            <p className="mt-3 text-center text-xs" style={{ color:'#9CA3AF' }}>
              New accounts are created as Employee. Admins can promote roles later.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
