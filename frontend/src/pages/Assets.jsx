import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

const CONDITIONS = ['New', 'Good', 'Fair', 'Poor'];

const STATUS_COLORS = {
  Available:          'border-accent text-accent',
  Allocated:          'border-blue-500 text-blue-600',
  Reserved:           'border-yellow-500 text-yellow-600',
  'Under Maintenance':'border-orange-500 text-orange-600',
  Lost:               'border-red-500 text-red-600',
  Retired:            'border-slate-400 text-slate-500',
  Disposed:           'border-slate-400 text-slate-500',
};

export default function Assets() {
  const { employee } = useAuth();
  const role = employee?.role;
  const canRegister = ['Admin', 'Asset Manager'].includes(role);
  const isEmployee  = role === 'Employee';
  const isDeptHead  = role === 'Department Head';

  const [assets,      setAssets]      = useState([]);
  const [categories,  setCategories]  = useState([]);
  const [departments, setDepartments] = useState([]);
  const [search,      setSearch]      = useState('');
  const [filterCat,   setFilterCat]   = useState('');
  const [filterStatus,setFilterStatus]= useState('');
  const [filterDept,  setFilterDept]  = useState('');
  const [showForm,    setShowForm]    = useState(false);
  const [selected,    setSelected]    = useState(null);
  const [editing,     setEditing]     = useState(null); // asset being edited

  async function load() {
    if (isEmployee) {
      const d = await api.get('/allocations?status=Active');
      setAssets((d.allocations || []).map((a) => ({ ...a.asset, _allocation: a })));
    } else {
      const params = [];
      if (search)      params.push(`search=${encodeURIComponent(search)}`);
      if (filterCat)   params.push(`category_id=${filterCat}`);
      if (filterStatus)params.push(`status=${encodeURIComponent(filterStatus)}`);
      if (filterDept && !isDeptHead) params.push(`department_id=${filterDept}`);
      const q = '/assets' + (params.length ? '?' + params.join('&') : '');
      const d = await api.get(q);
      setAssets(d.assets || []);
    }
  }

  useEffect(() => {
    load();
    api.get('/organization/categories').then((d) => setCategories(d.categories || []));
    if (canRegister) {
      api.get('/organization/departments').then((d) => setDepartments(d.departments || []));
    }
  }, []);

  useEffect(() => {
    if (isEmployee) return;
    const t = setTimeout(load, 300);
    return () => clearTimeout(t);
  }, [search, filterCat, filterStatus, filterDept]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">{isEmployee ? 'My Assets' : 'Assets'}</h1>
        {canRegister && (
          <button className="btn-primary" onClick={() => setShowForm(true)}>+ Register Asset</button>
        )}
      </div>

      {/* Filter bar — AM / Admin / Dept Head */}
      {!isEmployee && (
        <div className="flex flex-wrap gap-2">
          <input
            className="input max-w-xs"
            placeholder="Search tag, serial, name…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select className="input w-44" value={filterCat} onChange={(e) => setFilterCat(e.target.value)}>
            <option value="">All Categories</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select className="input w-44" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
            <option value="">All Statuses</option>
            {Object.keys(STATUS_COLORS).map((s) => <option key={s}>{s}</option>)}
          </select>
          {canRegister && (
            <select className="input w-44" value={filterDept} onChange={(e) => setFilterDept(e.target.value)}>
              <option value="">All Departments</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          )}
          {isDeptHead && (
            <p className="text-xs text-slate-500 self-center">Showing your department only.</p>
          )}
        </div>
      )}

      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-slate-500 text-left">
            <tr>
              <th className="py-2 pr-3">Tag</th>
              <th className="pr-3">Name</th>
              <th className="pr-3">Category</th>
              <th className="pr-3">Condition</th>
              <th className="pr-3">Status</th>
              <th className="pr-3">Location</th>
              {canRegister && <th className="pr-3">Bookable</th>}
              <th></th>
            </tr>
          </thead>
          <tbody>
            {assets.map((a) => (
              <tr
                key={a.id}
                className="border-t border-border hover:bg-slate-50 cursor-pointer"
                onClick={() => setSelected(a)}
              >
                <td className="py-2 pr-3 font-mono text-xs">{a.asset_tag}</td>
                <td className="pr-3">{a.name}</td>
                <td className="pr-3 text-slate-500">{a.category?.name || '—'}</td>
                <td className="pr-3 text-slate-500">{a.condition || '—'}</td>
                <td className="pr-3">
                  <span className={`badge ${STATUS_COLORS[a.status] || ''}`}>{a.status}</span>
                </td>
                <td className="pr-3 text-slate-500">{a.location || '—'}</td>
                {canRegister && (
                  <td className="pr-3" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => api.put(`/assets/${a.id}`, { ...a, is_bookable: !a.is_bookable, category_id: a.category_id || null, department_id: a.department_id || null }).then(load)}
                      className={`text-xs px-2 py-0.5 rounded-full border font-medium transition-all ${
                        a.is_bookable
                          ? 'bg-blue-50 text-blue-600 border-blue-300'
                          : 'bg-slate-50 text-slate-400 border-slate-200 hover:border-blue-300 hover:text-blue-500'
                      }`}
                    >
                      {a.is_bookable ? '✓ Bookable' : 'Set Bookable'}
                    </button>
                  </td>
                )}
                <td className="text-accent text-xs">View →</td>
              </tr>
            ))}
            {assets.length === 0 && (
              <tr>
                <td colSpan={7} className="py-6 text-center text-slate-400">
                  {isEmployee ? 'No assets currently allocated to you.' : 'No assets found.'}
                </td>
              </tr>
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

      {selected && (
        <AssetDetailModal
          asset={selected}
          canEdit={canRegister}
          categories={categories}
          departments={departments}
          onClose={() => setSelected(null)}
          onEdit={(a) => { setSelected(null); setEditing(a); }}
          onRefresh={load}
        />
      )}

      {editing && (
        <EditAssetModal
          asset={editing}
          categories={categories}
          departments={departments}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); load(); }}
        />
      )}
    </div>
  );
}

// ── Register Asset Modal ──────────────────────────────────────────────────────
function RegisterAssetModal({ categories, departments, onClose, onCreated }) {
  const [form, setForm] = useState({
    name: '', category_id: '', serial_number: '',
    acquisition_date: '', acquisition_cost: '',
    condition: 'Good', location: '', is_bookable: false, department_id: '',
  });
  const [extraFields, setExtraFields] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const selectedCat = categories.find((c) => c.id === form.category_id);
  const catExtraKeys = selectedCat?.extra_fields ? Object.keys(selectedCat.extra_fields) : [];

  async function submit(e) {
    e.preventDefault();
    setError(''); setSaving(true);
    try {
      await api.post('/assets', {
        ...form,
        acquisition_cost: form.acquisition_cost ? Number(form.acquisition_cost) : null,
        category_id:  form.category_id  || null,
        department_id:form.department_id|| null,
        documents: catExtraKeys.length ? [{ category_extra: extraFields }] : [],
      });
      onCreated();
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  }

  return (
    <Modal onClose={onClose} title="Register Asset">
      <form onSubmit={submit} className="space-y-3">
        <Field label="Name *">
          <input className="input" required value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </Field>

        <Field label="Category">
          <select className="input" value={form.category_id}
            onChange={(e) => { setForm({ ...form, category_id: e.target.value }); setExtraFields({}); }}>
            <option value="">— select —</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>

        {/* Dynamic category-specific fields */}
        {catExtraKeys.map((key) => (
          <Field key={key} label={key.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase())}>
            <input className="input" value={extraFields[key] || ''}
              onChange={(e) => setExtraFields({ ...extraFields, [key]: e.target.value })} />
          </Field>
        ))}

        <Field label="Serial Number">
          <input className="input" value={form.serial_number}
            onChange={(e) => setForm({ ...form, serial_number: e.target.value })} />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Acquisition Date">
            <input type="date" className="input" value={form.acquisition_date}
              onChange={(e) => setForm({ ...form, acquisition_date: e.target.value })} />
          </Field>
          <Field label="Acquisition Cost">
            <input type="number" className="input" value={form.acquisition_cost}
              onChange={(e) => setForm({ ...form, acquisition_cost: e.target.value })} />
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Condition">
            <select className="input" value={form.condition}
              onChange={(e) => setForm({ ...form, condition: e.target.value })}>
              {CONDITIONS.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Location">
            <input className="input" value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })} />
          </Field>
        </div>

        <Field label="Department">
          <select className="input" value={form.department_id}
            onChange={(e) => setForm({ ...form, department_id: e.target.value })}>
            <option value="">— unassigned —</option>
            {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </Field>

        <label className="flex items-center gap-2 text-sm cursor-pointer">
          <input type="checkbox" checked={form.is_bookable}
            onChange={(e) => setForm({ ...form, is_bookable: e.target.checked })} />
          Shared / bookable resource
        </label>

        <p className="text-xs text-slate-400">Asset Tag is auto-generated (AF-0001…). Status starts as Available.</p>

        {error && <div className="text-sm text-red-500">{error}</div>}
        <div className="flex gap-2 pt-1">
          <button className="btn-primary flex-1" type="submit" disabled={saving}>
            {saving ? 'Registering…' : 'Register'}
          </button>
          <button className="btn-outline flex-1" type="button" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}

// ── Edit Asset Modal ──────────────────────────────────────────────────────────
function EditAssetModal({ asset, categories, departments, onClose, onSaved }) {
  const [form, setForm] = useState({
    name:             asset.name,
    category_id:      asset.category_id || '',
    serial_number:    asset.serial_number || '',
    acquisition_date: asset.acquisition_date || '',
    acquisition_cost: asset.acquisition_cost || '',
    condition:        asset.condition || 'Good',
    location:         asset.location || '',
    is_bookable:      asset.is_bookable || false,
    department_id:    asset.department_id || '',
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError(''); setSaving(true);
    try {
      await api.put(`/assets/${asset.id}`, {
        ...form,
        acquisition_cost: form.acquisition_cost ? Number(form.acquisition_cost) : null,
        category_id:   form.category_id   || null,
        department_id: form.department_id || null,
      });
      onSaved();
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  }

  return (
    <Modal onClose={onClose} title={`Edit — ${asset.asset_tag}`}>
      <form onSubmit={submit} className="space-y-3">
        <Field label="Name *">
          <input className="input" required value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </Field>
        <Field label="Category">
          <select className="input" value={form.category_id}
            onChange={(e) => setForm({ ...form, category_id: e.target.value })}>
            <option value="">— select —</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="Serial Number">
          <input className="input" value={form.serial_number}
            onChange={(e) => setForm({ ...form, serial_number: e.target.value })} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Acquisition Date">
            <input type="date" className="input" value={form.acquisition_date}
              onChange={(e) => setForm({ ...form, acquisition_date: e.target.value })} />
          </Field>
          <Field label="Acquisition Cost">
            <input type="number" className="input" value={form.acquisition_cost}
              onChange={(e) => setForm({ ...form, acquisition_cost: e.target.value })} />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Condition">
            <select className="input" value={form.condition}
              onChange={(e) => setForm({ ...form, condition: e.target.value })}>
              {CONDITIONS.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Location">
            <input className="input" value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })} />
          </Field>
        </div>
        <Field label="Department">
          <select className="input" value={form.department_id}
            onChange={(e) => setForm({ ...form, department_id: e.target.value })}>
            <option value="">— unassigned —</option>
            {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </Field>
        <label className="flex items-center gap-2 text-sm cursor-pointer">
          <input type="checkbox" checked={form.is_bookable}
            onChange={(e) => setForm({ ...form, is_bookable: e.target.checked })} />
          Shared / bookable resource
        </label>
        {error && <div className="text-sm text-red-500">{error}</div>}
        <div className="flex gap-2 pt-1">
          <button className="btn-primary flex-1" type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Save Changes'}
          </button>
          <button className="btn-outline flex-1" type="button" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}

// ── Asset Detail Modal ────────────────────────────────────────────────────────
function AssetDetailModal({ asset, canEdit, categories, departments, onClose, onEdit, onRefresh }) {
  const [detail, setDetail] = useState(null);
  const [changingStatus, setChangingStatus] = useState(false);

  useEffect(() => {
    api.get(`/assets/${asset.id}`).then(setDetail);
  }, [asset.id]);

  async function changeStatus(status) {
    setChangingStatus(true);
    try {
      await api.patch(`/assets/${asset.id}/status`, { status });
      const d = await api.get(`/assets/${asset.id}`);
      setDetail(d);
      onRefresh();
    } catch (err) { alert(err.message); }
    finally { setChangingStatus(false); }
  }

  const LIFECYCLE_STATUSES = ['Available', 'Reserved', 'Lost', 'Retired', 'Disposed'];

  return (
    <Modal onClose={onClose} title={`${asset.asset_tag} — ${asset.name}`}>
      {!detail ? (
        <div className="text-sm text-slate-400">Loading…</div>
      ) : (
        <div className="space-y-4 text-sm">
          {!canEdit && (
            <div className="text-xs text-slate-400 bg-slate-50 border border-border rounded px-2 py-1">
              Read-only view
            </div>
          )}

          {/* Core fields */}
          <div className="grid grid-cols-2 gap-x-4 gap-y-1">
            {[
              ['Status',      <span className={`badge ${STATUS_COLORS[detail.asset.status] || ''}`}>{detail.asset.status}</span>],
              ['Condition',   detail.asset.condition],
              ['Category',    detail.asset.category?.name || '—'],
              ['Location',    detail.asset.location || '—'],
              ['Serial No.',  detail.asset.serial_number || '—'],
              ['Department',  detail.asset.department?.name || '—'],
              ['Acquired',    detail.asset.acquisition_date || '—'],
              ['Cost',        detail.asset.acquisition_cost ? `₹${detail.asset.acquisition_cost}` : '—'],
              ['Bookable',    detail.asset.is_bookable ? 'Yes' : 'No'],
            ].map(([label, val]) => (
              <div key={label}>
                <span className="text-slate-400">{label}: </span>
                <span className="text-slate-700">{val}</span>
              </div>
            ))}
          </div>

          {/* AM actions */}
          {canEdit && (
            <div className="flex flex-wrap gap-2 pt-1 border-t border-border">
              <button className="btn-primary text-xs" onClick={() => onEdit(detail.asset)}>
                Edit Asset
              </button>
              <select
                className="input text-xs py-1 w-auto"
                defaultValue=""
                disabled={changingStatus}
                onChange={(e) => e.target.value && changeStatus(e.target.value)}
              >
                <option value="">Change Status…</option>
                {LIFECYCLE_STATUSES.filter((s) => s !== detail.asset.status).map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
          )}

          {/* Allocation history */}
          <div>
            <h4 className="font-medium mb-2">Allocation History</h4>
            {detail.allocation_history?.length ? (
              <ul className="space-y-1 text-slate-500">
                {detail.allocation_history.map((a) => (
                  <li key={a.id} className="flex justify-between border-b border-border/40 pb-1">
                    <span>
                      <span className={`font-medium ${a.status === 'Active' ? 'text-blue-600' : ''}`}>{a.status}</span>
                      {' — '}{a.employee?.name || a.department?.name || '—'}
                      {a.return_condition_notes && (
                        <span className="text-xs text-slate-400 ml-1">· "{a.return_condition_notes}"</span>
                      )}
                    </span>
                    <span className="text-xs">{new Date(a.created_at).toLocaleDateString()}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="text-slate-400">No allocation history.</p>}
          </div>

          {/* Maintenance history */}
          <div>
            <h4 className="font-medium mb-2">Maintenance History</h4>
            {detail.maintenance_history?.length ? (
              <ul className="space-y-1 text-slate-500">
                {detail.maintenance_history.map((m) => (
                  <li key={m.id} className="border-b border-border/40 pb-1">
                    <div className="flex justify-between">
                      <span className="font-medium">{m.status}</span>
                      <span className="text-xs">{new Date(m.raised_at).toLocaleDateString()}</span>
                    </div>
                    <div>{m.issue_description}</div>
                    {m.resolution_notes && (
                      <div className="text-xs text-slate-400">Resolution: {m.resolution_notes}</div>
                    )}
                    {m.technician_name && (
                      <div className="text-xs text-slate-400">Technician: {m.technician_name}</div>
                    )}
                  </li>
                ))}
              </ul>
            ) : <p className="text-slate-400">No maintenance history.</p>}
          </div>
        </div>
      )}
    </Modal>
  );
}

// ── Shared helpers ────────────────────────────────────────────────────────────
export function Modal({ title, children, onClose }) {
  return (
    <div
      className="fixed inset-0 bg-green-950/40 backdrop-blur-sm flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <div
        className="card w-full max-w-lg max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center mb-4">
          <h3 className="font-medium">{title}</h3>
          <button className="text-slate-400 hover:text-slate-700 text-lg leading-none" onClick={onClose}>✕</button>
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
