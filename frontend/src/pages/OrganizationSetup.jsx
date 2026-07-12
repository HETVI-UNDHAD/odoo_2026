import { useEffect, useState } from 'react';
import { api } from '../api/client';

const ROLES = ['Employee', 'Department Head', 'Asset Manager', 'Admin'];

export default function OrganizationSetup() {
  const [tab, setTab] = useState('departments');

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Organization Setup</h1>
      <div className="flex gap-2">
        {[
          ['departments', 'Departments'],
          ['categories', 'Categories'],
          ['employees', 'Employees']
        ].map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`btn-outline ${tab === key ? 'border-accent text-accent' : ''}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'departments' && <Departments />}
      {tab === 'categories' && <Categories />}
      {tab === 'employees' && <Employees />}
    </div>
  );
}

function Departments() {
  const [list, setList] = useState([]);
  const [allEmployees, setAllEmployees] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [form, setForm] = useState({ name: '', head_employee_id: '', parent_department_id: '' });
  const [mode, setMode] = useState('create'); // 'create' | 'edit'
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function load() {
    const [d, e] = await Promise.all([
      api.get('/organization/departments'),
      api.get('/organization/employees'),
    ]);
    setList(d.departments);
    setAllEmployees(e.employees);
  }
  useEffect(() => { load(); }, []);

  // When a department is selected from the dropdown, populate the form
  function selectDepartment(id) {
    setSelectedId(id);
    setError('');
    if (!id) {
      setMode('create');
      setForm({ name: '', head_employee_id: '', parent_department_id: '' });
      return;
    }
    const dept = list.find((d) => d.id === id);
    if (!dept) return;
    setMode('edit');
    setForm({
      name: dept.name,
      head_employee_id: dept.head_employee_id || '',
      parent_department_id: dept.parent_department_id || '',
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        head_employee_id: form.head_employee_id || null,
        parent_department_id: form.parent_department_id || null,
      };
      if (mode === 'edit') {
        const dept = list.find((d) => d.id === selectedId);
        await api.put(`/organization/departments/${selectedId}`, { ...payload, status: dept.status });
      } else {
        await api.post('/organization/departments', payload);
        setForm({ name: '', head_employee_id: '', parent_department_id: '' });
        setSelectedId('');
        setMode('create');
      }
      await load();
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  }

  async function deactivate(id) {
    await api.patch(`/organization/departments/${id}/deactivate`);
    await load();
    if (selectedId === id) selectDepartment(id); // refresh form status
  }

  const selectedDept = list.find((d) => d.id === selectedId);
  const deptMembers = allEmployees.filter((emp) => emp.department_id === selectedId);
  const deptHeads = allEmployees.filter((emp) => emp.role === 'Department Head');

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      {/* Left: form */}
      <form onSubmit={handleSubmit} className="card space-y-3">
        <h3 className="font-medium">{mode === 'edit' ? 'Edit Department' : '+ Add Department'}</h3>

        {/* Department selector dropdown */}
        <div>
          <label className="label">Department</label>
          <select
            className="input"
            value={selectedId}
            onChange={(e) => selectDepartment(e.target.value)}
          >
            <option value="">— create new —</option>
            {list.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
        </div>

        {/* Name — editable in both modes */}
        <div>
          <label className="label">Name</label>
          <input
            className="input"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required
            placeholder="e.g. Engineering"
          />
        </div>

        {/* Head — only Department Head role employees */}
        <div>
          <label className="label">Department Head</label>
          <select
            className="input"
            value={form.head_employee_id}
            onChange={(e) => setForm({ ...form, head_employee_id: e.target.value })}
          >
            <option value="">— none —</option>
            {deptHeads.map((emp) => (
              <option key={emp.id} value={emp.id}>{emp.name}</option>
            ))}
          </select>
        </div>

        {/* Parent department */}
        <div>
          <label className="label">Parent Department</label>
          <select
            className="input"
            value={form.parent_department_id}
            onChange={(e) => setForm({ ...form, parent_department_id: e.target.value })}
          >
            <option value="">— none —</option>
            {list
              .filter((d) => d.id !== selectedId) // can't be own parent
              .map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </div>

        {error && <div className="text-sm text-red-500">{error}</div>}

        <div className="flex gap-2">
          <button className="btn-primary flex-1" disabled={saving}>
            {mode === 'edit' ? 'Save Changes' : 'Create'}
          </button>
          {mode === 'edit' && (
            <button
              type="button"
              className="btn-outline"
              onClick={() => selectDepartment('')}
            >
              Cancel
            </button>
          )}
        </div>

        {/* Deactivate button in edit mode */}
        {mode === 'edit' && selectedDept?.status === 'Active' && (
          <button
            type="button"
            className="w-full text-sm text-red-500 border border-red-200 rounded-lg py-1.5 hover:bg-red-50"
            onClick={() => deactivate(selectedId)}
          >
            Deactivate Department
          </button>
        )}
        {mode === 'edit' && selectedDept?.status === 'Inactive' && (
          <div className="text-xs text-center text-slate-400">This department is inactive</div>
        )}
      </form>

      {/* Right: department detail or full list */}
      <div className="lg:col-span-2 space-y-4">
        {/* Members of selected department */}
        {mode === 'edit' && (
          <div className="card">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-medium">{selectedDept?.name} — Members</h3>
              <span className={`badge ${selectedDept?.status === 'Active' ? 'border-accent text-accent' : 'border-border text-slate-500'}`}>
                {selectedDept?.status}
              </span>
            </div>
            {selectedDept?.head && (
              <div className="text-sm text-slate-600 mb-2">
                Head: <span className="font-medium">{selectedDept.head.name}</span>
                <span className="text-slate-400 ml-1">({selectedDept.head.email})</span>
              </div>
            )}
            {selectedDept?.parent && (
              <div className="text-sm text-slate-500 mb-3">Parent: {selectedDept.parent.name}</div>
            )}
            {deptMembers.length === 0
              ? <p className="text-sm text-slate-400">No employees assigned to this department.</p>
              : (
                <table className="w-full text-sm">
                  <thead className="text-slate-500 text-left">
                    <tr><th className="py-1">Name</th><th>Role</th><th>Status</th></tr>
                  </thead>
                  <tbody>
                    {deptMembers.map((emp) => (
                      <tr key={emp.id} className="border-t border-border/50">
                        <td className="py-1.5">{emp.name}</td>
                        <td><span className="badge border-accent text-accent">{emp.role}</span></td>
                        <td className="text-slate-500">{emp.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )
            }
          </div>
        )}

        {/* Full departments list */}
        <div className="card overflow-x-auto">
          <h3 className="font-medium mb-3">All Departments</h3>
          <table className="w-full text-sm">
            <thead className="text-slate-500 text-left">
              <tr><th className="py-2">Department</th><th>Head</th><th>Parent</th><th>Status</th><th></th></tr>
            </thead>
            <tbody>
              {list.map((d) => (
                <tr
                  key={d.id}
                  className={`border-t border-border hover:bg-slate-50 cursor-pointer ${
                    d.id === selectedId ? 'bg-accentSoft' : ''
                  }`}
                  onClick={() => selectDepartment(d.id)}
                >
                  <td className="py-2 font-medium">{d.name}</td>
                  <td className="text-slate-600">{d.head?.name || '—'}</td>
                  <td className="text-slate-500">{d.parent?.name || '—'}</td>
                  <td>
                    <span className={`badge ${
                      d.status === 'Active' ? 'border-accent text-accent' : 'border-border text-slate-500'
                    }`}>{d.status}</span>
                  </td>
                  <td>
                    {d.status === 'Active' && (
                      <button
                        className="text-xs text-red-500 hover:underline"
                        onClick={(e) => { e.stopPropagation(); deactivate(d.id); }}
                      >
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
  );
}

function Categories() {
  const [list, setList] = useState([]);
  const [name, setName] = useState('');
  const [warranty, setWarranty] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function load() {
    try {
      const d = await api.get('/organization/categories');
      setList(d.categories || []);
    } catch (err) { setError(err.message); }
  }
  useEffect(() => { load(); }, []);

  async function create(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await api.post('/organization/categories', {
        name,
        extra_fields: warranty ? { warranty_period_months: Number(warranty) } : {}
      });
      setName('');
      setWarranty('');
      await load();
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <form onSubmit={create} className="card space-y-3">
        <h3 className="font-medium">+ Add Category</h3>
        <div>
          <label className="label">Name</label>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} required placeholder="e.g. Laptops" />
        </div>
        <div>
          <label className="label">Warranty period (months, optional)</label>
          <input className="input" type="number" value={warranty} onChange={(e) => setWarranty(e.target.value)} />
        </div>
        {error && <div className="text-sm text-red-500">{error}</div>}
        <button className="btn-primary w-full" disabled={saving}>Create</button>
      </form>
      <div className="lg:col-span-2 card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-slate-500 text-left">
            <tr><th className="py-2">Category</th><th>Warranty (months)</th></tr>
          </thead>
          <tbody>
            {list.length === 0 && (
              <tr><td colSpan={2} className="py-4 text-center text-slate-400">No categories yet. Add one using the form.</td></tr>
            )}
            {list.map((c) => (
              <tr key={c.id} className="border-t border-border/60">
                <td className="py-2">{c.name}</td>
                <td className="text-slate-500">{c.extra_fields?.warranty_period_months ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Employees() {
  const [list, setList] = useState([]);

  async function load() {
    const d = await api.get('/organization/employees');
    setList(d.employees);
  }
  useEffect(() => { load(); }, []);

  async function promote(id, role) {
    await api.patch(`/organization/employees/${id}/role`, { role });
    load();
  }

  return (
    <div className="card overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-slate-500 text-left">
          <tr><th className="py-2">Name</th><th>Email</th><th>Department</th><th>Role</th><th>Status</th><th>Promote to</th></tr>
        </thead>
        <tbody>
          {list.map((e) => (
            <tr key={e.id} className="border-t border-border/60">
              <td className="py-2">{e.name}</td>
              <td className="text-slate-500">{e.email}</td>
              <td>{e.department?.name || '—'}</td>
              <td><span className="badge border-accent text-accent">{e.role}</span></td>
              <td>{e.status}</td>
              <td>
                <select
                  className="input py-1"
                  value=""
                  onChange={(ev) => ev.target.value && promote(e.id, ev.target.value)}
                >
                  <option value="">select role…</option>
                  {ROLES.filter((r) => r !== e.role).map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-xs text-slate-500 mt-2">This is the only place roles are assigned. Editing a department here also drives dropdowns in Assets &amp; Allocation.</p>
    </div>
  );
}
