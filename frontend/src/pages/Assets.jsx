import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

/* ── Shared Modal ─────────────────────────────────── */
export function Modal({ title, children, onClose, size = 'lg' }) {
  const maxW = size === 'sm' ? 'max-w-sm' : size === 'md' ? 'max-w-md' : 'max-w-lg';
  return (
    <div
      className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fadeIn"
      onClick={onClose}
    >
      <div
        className={`card w-full ${maxW} max-h-[90vh] overflow-y-auto animate-fadeUp`}
        onClick={e => e.stopPropagation()}
      >
        <div className="flex justify-between items-center mb-5">
          <h3 className="text-base font-bold text-[#111827] dark:text-white">{title}</h3>
          <button
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#6B7280] hover:bg-[#F3F4F6] transition"
            onClick={onClose}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Field({ label, children }) {
  return (
    <div>
      <label className="label">{label}</label>
      {children}
    </div>
  );
}

/* ── Status badges ────────────────────────────────── */
const STATUS_BADGE = {
  Available:          'badge-green',
  Allocated:          'badge-blue',
  Reserved:           'badge-yellow',
  'Under Maintenance':'badge-yellow',
  Lost:               'badge-red',
  Retired:            'badge-gray',
  Disposed:           'badge-gray',
};

/* ── Main page ────────────────────────────────────── */
export default function Assets() {
  const { employee } = useAuth();
  const role        = employee?.role;
  const canRegister = ['Admin', 'Asset Manager'].includes(role);
  const isEmployee  = role === 'Employee';
  const isDeptHead  = role === 'Department Head';

  const [assets,      setAssets]      = useState([]);
  const [categories,  setCategories]  = useState([]);
  const [departments, setDepartments] = useState([]);
  const [search,      setSearch]      = useState('');
  const [showForm,    setShowForm]    = useState(false);
  const [selected,    setSelected]    = useState(null);

  async function load() {
    if (isEmployee) {
      const d = await api.get('/allocations?status=Active');
      setAssets((d.allocations || []).map(a => ({ ...a.asset, _allocation: a })));
    } else {
      const q = search ? `/assets?search=${encodeURIComponent(search)}` : '/assets';
      const d = await api.get(q);
      setAssets(d.assets || []);
    }
  }

  useEffect(() => {
    load();
    if (canRegister) {
      api.get('/organization/categories').then(d => setCategories(d.categories || []));
      api.get('/organization/departments').then(d => setDepartments(d.departments || []));
    }
  }, []);

  useEffect(() => {
    if (isEmployee) return;
    const t = setTimeout(load, 300);
    return () => clearTimeout(t);
  }, [search]);

  return (
    <div className="space-y-6 animate-fadeUp">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#111827] dark:text-white">
            {isEmployee ? 'My Assets' : 'Assets'}
          </h1>
          <p className="text-sm text-[#6B7280] mt-0.5">
            {isEmployee ? 'Assets currently allocated to you' : 'Manage and track all organizational assets'}
          </p>
        </div>
        {canRegister && (
          <button className="btn btn-primary" onClick={() => setShowForm(true)}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M12 5v14M5 12h14"/></svg>
            Register Asset
          </button>
        )}
      </div>

      {/* Search */}
      {!isEmployee && (
        <div className="relative max-w-sm">
          <span className="absolute inset-y-0 left-3 flex items-center pointer-events-none text-[#9CA3AF]">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="6"/><path d="M21 21l-4.35-4.35"/></svg>
          </span>
          <input
            className="input pl-9"
            placeholder="Search by tag, serial, or name…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
      )}

      {isDeptHead && employee?.department_id && (
        <p className="text-xs text-[#6B7280]">Showing assets for your department only.</p>
      )}

      {/* Table */}
      <div className="card p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table>
            <thead>
              <tr>
                <th>Tag</th><th>Name</th><th>Category</th>
                <th>Status</th><th>Location</th><th></th>
              </tr>
            </thead>
            <tbody>
              {assets.map(a => (
                <tr key={a.id} className="cursor-pointer" onClick={() => setSelected(a)}>
                  <td><span className="font-mono text-xs font-bold text-[#111827] dark:text-white">{a.asset_tag}</span></td>
                  <td className="font-medium">{a.name}</td>
                  <td className="text-[#6B7280]">{a.category?.name || '—'}</td>
                  <td><span className={`badge ${STATUS_BADGE[a.status] ?? 'badge-gray'}`}>{a.status}</span></td>
                  <td className="text-[#6B7280]">{a.location || '—'}</td>
                  <td>
                    <span className="text-[#16A34A] text-xs font-semibold">View →</span>
                  </td>
                </tr>
              ))}
              {assets.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-12 text-center">
                    <div className="flex flex-col items-center gap-2 text-[#9CA3AF]">
                      <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" className="opacity-40"><path d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z"/></svg>
                      <p className="text-sm">{isEmployee ? 'No assets allocated to you.' : 'No assets found.'}</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showForm && (
        <RegisterAssetModal
          categories={categories}
          departments={departments}
          onClose={() => setShowForm(false)}
          onCreated={() => { setShowForm(false); load(); }}
        />
      )}
      {selected && (
        <AssetDetailModal
          asset={selected}
          canEdit={canRegister}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
}

/* ── Register modal ───────────────────────────────── */
function RegisterAssetModal({ categories, departments, onClose, onCreated }) {
  const [form, setForm] = useState({
    name: '', category_id: '', serial_number: '', acquisition_date: '',
    acquisition_cost: '', condition: 'Good', location: '', is_bookable: false, department_id: ''
  });
  const [error, setError] = useState('');
  const [busy,  setBusy]  = useState(false);

  async function submit(e) {
    e.preventDefault(); setError(''); setBusy(true);
    try {
      await api.post('/assets', {
        ...form,
        acquisition_cost: form.acquisition_cost ? Number(form.acquisition_cost) : null,
        category_id:   form.category_id   || null,
        department_id: form.department_id || null,
      });
      onCreated();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return (
    <Modal onClose={onClose} title="Register New Asset">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Asset Name">
          <input className="input" required placeholder="e.g. Dell Laptop XPS 15"
            value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
        </Field>
        <Field label="Category">
          <select className="input" value={form.category_id} onChange={e => setForm({ ...form, category_id: e.target.value })}>
            <option value="">— select category —</option>
            {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="Serial Number">
          <input className="input" placeholder="SN-XXXXXXXX"
            value={form.serial_number} onChange={e => setForm({ ...form, serial_number: e.target.value })} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Acquisition Date">
            <input type="date" className="input" value={form.acquisition_date}
              onChange={e => setForm({ ...form, acquisition_date: e.target.value })} />
          </Field>
          <Field label="Acquisition Cost">
            <input type="number" className="input" placeholder="0.00"
              value={form.acquisition_cost} onChange={e => setForm({ ...form, acquisition_cost: e.target.value })} />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Condition">
            <input className="input" value={form.condition}
              onChange={e => setForm({ ...form, condition: e.target.value })} />
          </Field>
          <Field label="Location">
            <input className="input" placeholder="e.g. Floor 3, Room 12"
              value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} />
          </Field>
        </div>
        <Field label="Department">
          <select className="input" value={form.department_id} onChange={e => setForm({ ...form, department_id: e.target.value })}>
            <option value="">— unassigned —</option>
            {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </Field>
        <label className="flex items-center gap-2.5 text-sm text-[#374151] cursor-pointer">
          <input type="checkbox" className="accent-[#16A34A] w-4 h-4 rounded"
            checked={form.is_bookable} onChange={e => setForm({ ...form, is_bookable: e.target.checked })} />
          Shared / bookable resource
        </label>
        {error && (
          <div className="text-sm text-[#EF4444] bg-red-50 border border-red-200 rounded-[10px] px-3 py-2">{error}</div>
        )}
        <div className="flex gap-2 pt-1">
          <button className="btn btn-primary flex-1" type="submit" disabled={busy}>
            {busy ? 'Registering…' : 'Register Asset'}
          </button>
          <button className="btn btn-secondary flex-1" type="button" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}

/* ── Detail modal ─────────────────────────────────── */
function AssetDetailModal({ asset, canEdit, onClose }) {
  const [detail, setDetail] = useState(null);
  useEffect(() => { api.get(`/assets/${asset.id}`).then(setDetail); }, [asset.id]);

  return (
    <Modal onClose={onClose} title={`${asset.asset_tag} — ${asset.name}`}>
      {!detail ? (
        <div className="space-y-3">
          {[1,2,3].map(i => <div key={i} className="skeleton h-8 rounded-[10px]" />)}
        </div>
      ) : (
        <div className="space-y-5 text-sm">
          {!canEdit && (
            <div className="text-xs text-[#6B7280] bg-[#F9FAFB] border border-[#E5E7EB] rounded-[10px] px-3 py-2">
              Read-only view
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            {[
              ['Status',    detail.asset.status],
              ['Location',  detail.asset.location || '—'],
              ['Condition', detail.asset.condition],
              ['Category',  detail.asset.category?.name || '—'],
            ].map(([k, v]) => (
              <div key={k} className="bg-[#F9FAFB] dark:bg-[#334155] rounded-[10px] px-3 py-2.5">
                <div className="text-xs text-[#6B7280] mb-0.5">{k}</div>
                <div className="font-semibold text-[#111827] dark:text-white">{v}</div>
              </div>
            ))}
          </div>
          <div>
            <h4 className="font-bold text-[#111827] dark:text-white mb-2">Allocation History</h4>
            <ul className="space-y-1.5">
              {detail.allocation_history?.length
                ? detail.allocation_history.map(a => (
                    <li key={a.id} className="flex justify-between text-xs py-1.5 border-b border-[#F3F4F6] last:border-0">
                      <span>{a.status} — {a.employee?.name || a.department?.name || '—'}</span>
                      <span className="text-[#9CA3AF]">{new Date(a.created_at).toLocaleDateString()}</span>
                    </li>
                  ))
                : <li className="text-[#9CA3AF] text-xs">No allocation history.</li>
              }
            </ul>
          </div>
          <div>
            <h4 className="font-bold text-[#111827] dark:text-white mb-2">Maintenance History</h4>
            <ul className="space-y-1.5">
              {detail.maintenance_history?.length
                ? detail.maintenance_history.map(m => (
                    <li key={m.id} className="flex justify-between text-xs py-1.5 border-b border-[#F3F4F6] last:border-0">
                      <span>{m.status} — {m.issue_description}</span>
                      <span className="text-[#9CA3AF]">{new Date(m.raised_at).toLocaleDateString()}</span>
                    </li>
                  ))
                : <li className="text-[#9CA3AF] text-xs">No maintenance history.</li>
              }
            </ul>
          </div>
        </div>
      )}
    </Modal>
  );
}
