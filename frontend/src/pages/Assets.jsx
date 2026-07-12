import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

const STATUS_COLORS = {
  Available: 'border-accent text-accent',
  Allocated: 'border-blue-500 text-blue-600',
  Reserved: 'border-yellow-500 text-yellow-600',
  'Under Maintenance': 'border-orange-500 text-orange-600',
  Lost: 'border-red-500 text-red-600',
  Retired: 'border-slate-400 text-slate-500',
  Disposed: 'border-slate-400 text-slate-500'
};

export default function Assets() {
  const { employee } = useAuth();
  const role = employee?.role;
  const canRegister = ['Admin', 'Asset Manager'].includes(role);
  const isEmployee = role === 'Employee';
  const isDeptHead = role === 'Department Head';

  const [assets, setAssets] = useState([]);
  const [categories, setCategories] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [selected, setSelected] = useState(null);

  async function load() {
    if (isEmployee) {
      // Employees: only their own allocated assets via /allocations
      const d = await api.get(`/allocations?status=Active`);
      setAssets((d.allocations || []).map((a) => ({ ...a.asset, _allocation: a })));
    } else {
      let q = '/assets';
      const params = [];
      if (search) params.push(`search=${encodeURIComponent(search)}`);
      // Dept Head scoping is enforced server-side; no need to pass department_id
      if (params.length) q += '?' + params.join('&');
      const d = await api.get(q);
      setAssets(d.assets || []);
    }
  }

  useEffect(() => {
    load();
    if (canRegister) {
      api.get('/organization/categories').then((d) => setCategories(d.categories));
      api.get('/organization/departments').then((d) => setDepartments(d.departments));
    }
  }, []);

  useEffect(() => {
    if (isEmployee) return;
    const t = setTimeout(load, 300);
    return () => clearTimeout(t);
  }, [search]);

  const title = isEmployee ? 'My Assets' : 'Assets';

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">{title}</h1>
        {canRegister && (
          <button className="btn-primary" onClick={() => setShowForm(true)}>+ Register Asset</button>
        )}
      </div>

      {!isEmployee && (
        <input
          className="input max-w-md"
          placeholder="Search by tag, serial, or name…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      )}

      {isDeptHead && employee?.department_id && (
        <p className="text-xs text-slate-500">Showing assets for your department only.</p>
      )}

      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-slate-500 text-left">
            <tr><th className="py-2">Tag</th><th>Name</th><th>Category</th><th>Status</th><th>Location</th><th></th></tr>
          </thead>
          <tbody>
            {assets.map((a) => (
              <tr key={a.id} className="border-t border-border hover:bg-slate-50 cursor-pointer" onClick={() => setSelected(a)}>
                <td className="py-2">{a.asset_tag}</td>
                <td>{a.name}</td>
                <td>{a.category?.name || '—'}</td>
                <td><span className={`badge ${STATUS_COLORS[a.status] || ''}`}>{a.status}</span></td>
                <td>{a.location || '—'}</td>
                <td className="text-accent text-xs">View →</td>
              </tr>
            ))}
            {assets.length === 0 && (
              <tr><td colSpan={6} className="py-4 text-center text-slate-500">
                {isEmployee ? 'No assets currently allocated to you.' : 'No assets found.'}
              </td></tr>
            )}
          </tbody>
        </table>
      </div>

      {showForm && (
        <RegisterAssetModal
          categories={categories}
          departments={departments}
          onClose={() => setShowForm(false)}
          onCreated={() => { setShowForm(false); load(); }}
        />
      )}
      {selected && <AssetDetailModal asset={selected} canEdit={canRegister} onClose={() => setSelected(null)} />}
    </div>
  );
}

function RegisterAssetModal({ categories, departments, onClose, onCreated }) {
  const [form, setForm] = useState({
    name: '', category_id: '', serial_number: '', acquisition_date: '', acquisition_cost: '',
    condition: 'Good', location: '', is_bookable: false, department_id: ''
  });
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    setError('');
    try {
      await api.post('/assets', {
        ...form,
        acquisition_cost: form.acquisition_cost ? Number(form.acquisition_cost) : null,
        category_id: form.category_id || null,
        department_id: form.department_id || null
      });
      onCreated();
    } catch (err) { setError(err.message); }
  }

  return (
    <Modal onClose={onClose} title="Register Asset">
      <form onSubmit={submit} className="space-y-3">
        <Field label="Name"><input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
        <Field label="Category">
          <select className="input" value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })}>
            <option value="">— select —</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="Serial Number"><input className="input" value={form.serial_number} onChange={(e) => setForm({ ...form, serial_number: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Acquisition Date"><input type="date" className="input" value={form.acquisition_date} onChange={(e) => setForm({ ...form, acquisition_date: e.target.value })} /></Field>
          <Field label="Acquisition Cost"><input type="number" className="input" value={form.acquisition_cost} onChange={(e) => setForm({ ...form, acquisition_cost: e.target.value })} /></Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Condition"><input className="input" value={form.condition} onChange={(e) => setForm({ ...form, condition: e.target.value })} /></Field>
          <Field label="Location"><input className="input" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></Field>
        </div>
        <Field label="Department">
          <select className="input" value={form.department_id} onChange={(e) => setForm({ ...form, department_id: e.target.value })}>
            <option value="">— unassigned —</option>
            {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </Field>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.is_bookable} onChange={(e) => setForm({ ...form, is_bookable: e.target.checked })} />
          Shared / bookable resource
        </label>
        {error && <div className="text-sm text-red-500">{error}</div>}
        <div className="flex gap-2 pt-2">
          <button className="btn-primary flex-1" type="submit">Register</button>
          <button className="btn-outline flex-1" type="button" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}

function AssetDetailModal({ asset, canEdit, onClose }) {
  const [detail, setDetail] = useState(null);
  useEffect(() => { api.get(`/assets/${asset.id}`).then(setDetail); }, [asset.id]);

  return (
    <Modal onClose={onClose} title={`${asset.asset_tag} — ${asset.name}`}>
      {!detail ? <div className="text-sm text-slate-500">Loading…</div> : (
        <div className="space-y-4 text-sm">
          {!canEdit && (
            <div className="text-xs text-slate-400 bg-slate-50 border border-border rounded px-2 py-1">Read-only view</div>
          )}
          <div className="grid grid-cols-2 gap-2">
            <div><span className="text-slate-500">Status:</span> {detail.asset.status}</div>
            <div><span className="text-slate-500">Location:</span> {detail.asset.location || '—'}</div>
            <div><span className="text-slate-500">Condition:</span> {detail.asset.condition}</div>
            <div><span className="text-slate-500">Category:</span> {detail.asset.category?.name || '—'}</div>
          </div>
          <div>
            <h4 className="font-medium mb-1">Allocation History</h4>
            <ul className="space-y-1 text-slate-500">
              {detail.allocation_history?.length ? detail.allocation_history.map((a) => (
                <li key={a.id}>{a.status} — {a.employee?.name || a.department?.name || '—'} ({new Date(a.created_at).toLocaleDateString()})</li>
              )) : <li>No allocation history.</li>}
            </ul>
          </div>
          <div>
            <h4 className="font-medium mb-1">Maintenance History</h4>
            <ul className="space-y-1 text-slate-500">
              {detail.maintenance_history?.length ? detail.maintenance_history.map((m) => (
                <li key={m.id}>{m.status} — {m.issue_description} ({new Date(m.raised_at).toLocaleDateString()})</li>
              )) : <li>No maintenance history.</li>}
            </ul>
          </div>
        </div>
      )}
    </Modal>
  );
}

export function Modal({ title, children, onClose }) {
  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="card w-full max-w-lg max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between items-center mb-3">
          <h3 className="font-medium">{title}</h3>
          <button className="text-slate-400 hover:text-slate-700" onClick={onClose}>✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div>
      <label className="label">{label}</label>
      {children}
    </div>
  );
}
