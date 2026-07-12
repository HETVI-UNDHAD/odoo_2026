import { useEffect, useState } from 'react';
import { api } from '../api/client';

const ROLES = ['Employee', 'Department Head', 'Asset Manager', 'Admin'];

export default function OrganizationSetup() {
  const [tab, setTab] = useState('departments');

  return (
    <div className="space-y-6 animate-fadeUp">
      <div>
        <h1 className="text-2xl font-bold text-textPrimary">Organization Setup</h1>
        <p className="text-sm text-textSecondary mt-0.5">Manage departments, asset categories, and employee roles</p>
      </div>

      {/* Tab bar */}
      <div className="flex gap-2 border-b border-border pb-0">
        {[['departments','Departments'],['categories','Categories'],['employees','Employees']].map(([key, label]) => (
          <button key={key} onClick={() => setTab(key)}
            className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-all duration-150 -mb-px ${
              tab === key
                ? 'border-primary text-primary'
                : 'border-transparent text-textSecondary hover:text-textPrimary'
            }`}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'departments' && <Departments />}
      {tab === 'categories'  && <Categories />}
      {tab === 'employees'   && <Employees />}
    </div>
  );
}

function Departments() {
  const [list,         setList]         = useState([]);
  const [allEmployees, setAllEmployees] = useState([]);
  const [selectedId,   setSelectedId]   = useState('');
  const [form,         setForm]         = useState({ name: '', head_employee_id: '', parent_department_id: '' });
  const [mode,         setMode]         = useState('create');
  const [error,        setError]        = useState('');
  const [saving,       setSaving]       = useState(false);

  async function load() {
    const [d, e] = await Promise.all([
      api.get('/organization/departments'),
      api.get('/organization/employees'),
    ]);
    setList(d.departments || []);
    setAllEmployees(e.employees || []);
  }
  useEffect(() => { load(); }, []);

  function selectDepartment(id) {
    setSelectedId(id); setError('');
    if (!id) { setMode('create'); setForm({ name: '', head_employee_id: '', parent_department_id: '' }); return; }
    const dept = list.find(d => d.id === id);
    if (!dept) return;
    setMode('edit');
    setForm({ name: dept.name, head_employee_id: dept.head_employee_id || '', parent_department_id: dept.parent_department_id || '' });
  }

  async function handleSubmit(e) {
    e.preventDefault(); setError(''); setSaving(true);
    try {
      const payload = { name: form.name, head_employee_id: form.head_employee_id || null, parent_department_id: form.parent_department_id || null };
      if (mode === 'edit') {
        const dept = list.find(d => d.id === selectedId);
        await api.put(`/organization/departments/${selectedId}`, { ...payload, status: dept.status });
      } else {
        await api.post('/organization/departments', payload);
        setForm({ name: '', head_employee_id: '', parent_department_id: '' });
        setSelectedId(''); setMode('create');
      }
      await load();
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  }

  async function deactivate(id) {
    await api.patch(`/organization/departments/${id}/deactivate`);
    await load();
    if (selectedId === id) selectDepartment(id);
  }

  const selectedDept = list.find(d => d.id === selectedId);
  const deptMembers  = allEmployees.filter(emp => emp.department_id === selectedId);
  const deptHeads    = allEmployees.filter(emp => emp.role === 'Department Head');

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <form onSubmit={handleSubmit} className="card space-y-4">
        <h3 className="section-title">{mode === 'edit' ? 'Edit Department' : 'Add Department'}</h3>
        <div>
          <label className="label">Department</label>
          <select className="input" value={selectedId} onChange={e => selectDepartment(e.target.value)}>
            <option value="">— create new —</option>
            {list.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Name</label>
          <input className="input" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}
            required placeholder="e.g. Engineering" />
        </div>
        <div>
          <label className="label">Department Head</label>
          <select className="input" value={form.head_employee_id} onChange={e => setForm({ ...form, head_employee_id: e.target.value })}>
            <option value="">— none —</option>
            {deptHeads.map(emp => <option key={emp.id} value={emp.id}>{emp.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Parent Department</label>
          <select className="input" value={form.parent_department_id} onChange={e => setForm({ ...form, parent_department_id: e.target.value })}>
            <option value="">— none —</option>
            {list.filter(d => d.id !== selectedId).map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </div>
        {error && <div className="text-sm text-danger bg-red-50 border border-red-200 rounded-[10px] px-3 py-2">{error}</div>}
        <div className="flex gap-2">
          <button className="btn-primary flex-1" disabled={saving}>{mode === 'edit' ? 'Save Changes' : 'Create'}</button>
          {mode === 'edit' && <button type="button" className="btn-secondary" onClick={() => selectDepartment('')}>Cancel</button>}
        </div>
        {mode === 'edit' && selectedDept?.status === 'Active' && (
          <button type="button" className="w-full btn-danger" onClick={() => deactivate(selectedId)}>
            Deactivate Department
          </button>
        )}
        {mode === 'edit' && selectedDept?.status === 'Inactive' && (
          <div className="text-xs text-center text-textSecondary">This department is inactive</div>
        )}
      </form>

      <div className="lg:col-span-2 space-y-6">
        {mode === 'edit' && (
          <div className="card">
            <div className="flex items-center justify-between mb-4">
              <h3 className="section-title">{selectedDept?.name} — Members</h3>
              <span className={selectedDept?.status === 'Active' ? 'badge-green' : 'badge-gray'}>
                {selectedDept?.status}
              </span>
            </div>
            {selectedDept?.head && (
              <p className="text-sm text-textSecondary mb-3">
                Head: <span className="font-semibold text-textPrimary">{selectedDept.head.name}</span>
                <span className="text-textSecondary ml-1">({selectedDept.head.email})</span>
              </p>
            )}
            {deptMembers.length === 0
              ? <p className="text-sm text-textSecondary">No employees assigned to this department.</p>
              : (
                <table>
                  <thead><tr><th>Name</th><th>Role</th><th>Status</th></tr></thead>
                  <tbody>
                    {deptMembers.map(emp => (
                      <tr key={emp.id}>
                        <td className="font-medium text-textPrimary">{emp.name}</td>
                        <td><span className="badge-green">{emp.role}</span></td>
                        <td className="text-textSecondary">{emp.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )
            }
          </div>
        )}

        <div className="card p-0 overflow-hidden">
          <div className="px-6 py-4 border-b border-border">
            <h3 className="section-title">All Departments</h3>
          </div>
          <div className="overflow-x-auto">
            <table>
              <thead><tr><th>Department</th><th>Head</th><th>Parent</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {list.map(d => (
                  <tr key={d.id} className={`cursor-pointer ${d.id === selectedId ? 'bg-green-50' : ''}`}
                    onClick={() => selectDepartment(d.id)}>
                    <td className="font-semibold text-textPrimary">{d.name}</td>
                    <td className="text-textSecondary">{d.head?.name || '—'}</td>
                    <td className="text-textSecondary">{d.parent?.name || '—'}</td>
                    <td><span className={d.status === 'Active' ? 'badge-green' : 'badge-gray'}>{d.status}</span></td>
                    <td>
                      {d.status === 'Active' && (
                        <button className="text-xs text-danger hover:underline"
                          onClick={e => { e.stopPropagation(); deactivate(d.id); }}>
                          Deactivate
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

function Categories() {
  const [list,     setList]     = useState([]);
  const [name,     setName]     = useState('');
  const [warranty, setWarranty] = useState('');
  const [error,    setError]    = useState('');
  const [saving,   setSaving]   = useState(false);

  async function load() {
    try { const d = await api.get('/organization/categories'); setList(d.categories || []); }
    catch (err) { setError(err.message); }
  }
  useEffect(() => { load(); }, []);

  async function create(e) {
    e.preventDefault(); setError(''); setSaving(true);
    try {
      await api.post('/organization/categories', {
        name,
        extra_fields: warranty ? { warranty_period_months: Number(warranty) } : {}
      });
      setName(''); setWarranty(''); await load();
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <form onSubmit={create} className="card space-y-4">
        <h3 className="section-title">Add Category</h3>
        <div>
          <label className="label">Name</label>
          <input className="input" value={name} onChange={e => setName(e.target.value)} required placeholder="e.g. Laptops" />
        </div>
        <div>
          <label className="label">Warranty Period (months)</label>
          <input className="input" type="number" placeholder="e.g. 24" value={warranty} onChange={e => setWarranty(e.target.value)} />
        </div>
        {error && <div className="text-sm text-danger bg-red-50 border border-red-200 rounded-[10px] px-3 py-2">{error}</div>}
        <button className="btn-primary w-full" disabled={saving}>Create Category</button>
      </form>

      <div className="lg:col-span-2 card p-0 overflow-hidden">
        <div className="px-6 py-4 border-b border-border">
          <h3 className="section-title">All Categories</h3>
        </div>
        <div className="overflow-x-auto">
          <table>
            <thead><tr><th>Category</th><th>Warranty (months)</th></tr></thead>
            <tbody>
              {list.length === 0 && (
                <tr><td colSpan={2} className="py-8 text-center text-textSecondary">No categories yet.</td></tr>
              )}
              {list.map(c => (
                <tr key={c.id}>
                  <td className="font-medium text-textPrimary">{c.name}</td>
                  <td className="text-textSecondary">{c.extra_fields?.warranty_period_months ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function Employees() {
  const [list, setList] = useState([]);

  async function load() {
    const d = await api.get('/organization/employees');
    setList(d.employees || []);
  }
  useEffect(() => { load(); }, []);

  async function promote(id, role) {
    await api.patch(`/organization/employees/${id}/role`, { role });
    load();
  }

  return (
    <div className="card p-0 overflow-hidden">
      <div className="px-6 py-4 border-b border-border flex items-center justify-between">
        <h3 className="section-title">All Employees</h3>
        <span className="text-xs text-textSecondary">{list.length} total</span>
      </div>
      <div className="overflow-x-auto">
        <table>
          <thead><tr><th>Name</th><th>Email</th><th>Department</th><th>Role</th><th>Status</th><th>Promote to</th></tr></thead>
          <tbody>
            {list.map(e => (
              <tr key={e.id}>
                <td className="font-semibold text-textPrimary">{e.name}</td>
                <td className="text-textSecondary">{e.email}</td>
                <td className="text-textSecondary">{e.department?.name || '—'}</td>
                <td><span className="badge-green">{e.role}</span></td>
                <td><span className={e.status === 'Active' ? 'badge-green' : 'badge-gray'}>{e.status}</span></td>
                <td>
                  <select className="input" style={{ height: 32, fontSize: 12, padding: '0 8px' }}
                    value="" onChange={ev => ev.target.value && promote(e.id, ev.target.value)}>
                    <option value="">Change role…</option>
                    {ROLES.filter(r => r !== e.role).map(r => <option key={r} value={r}>{r}</option>)}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="px-6 py-3 border-t border-border">
        <p className="text-xs text-textSecondary">Role changes take effect immediately. Admins can promote any employee.</p>
      </div>
    </div>
  );
}
