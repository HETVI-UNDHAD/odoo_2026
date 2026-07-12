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
  const [employees, setEmployees] = useState([]);
  const [form, setForm] = useState({ name: '', head_employee_id: '', parent_department_id: '' });
  const [error, setError] = useState('');

  async function load() {
    const d = await api.get('/organization/departments');
    setList(d.departments);
    const e = await api.get('/organization/employees');
    setEmployees(e.employees);
  }
  useEffect(() => { load(); }, []);

  async function create(e) {
    e.preventDefault();
    setError('');
    try {
      await api.post('/organization/departments', {
        name: form.name,
        head_employee_id: form.head_employee_id || null,
        parent_department_id: form.parent_department_id || null
      });
      setForm({ name: '', head_employee_id: '', parent_department_id: '' });
      load();
    } catch (err) { setError(err.message); }
  }

  async function deactivate(id) {
    await api.patch(`/organization/departments/${id}/deactivate`);
    load();
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <form onSubmit={create} className="card space-y-3">
        <h3 className="font-medium">+ Add Department</h3>
        <div>
          <label className="label">Name</label>
          <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        </div>
        <div>
          <label className="label">Department Head</label>
          <select className="input" value={form.head_employee_id} onChange={(e) => setForm({ ...form, head_employee_id: e.target.value })}>
            <option value="">— none —</option>
            {employees.map((emp) => <option key={emp.id} value={emp.id}>{emp.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Parent Department</label>
          <select className="input" value={form.parent_department_id} onChange={(e) => setForm({ ...form, parent_department_id: e.target.value })}>
            <option value="">— none —</option>
            {list.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </div>
        {error && <div className="text-sm text-red-500">{error}</div>}
        <button className="btn-primary w-full">Create</button>
      </form>

      <div className="lg:col-span-2 card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-slate-500 text-left">
            <tr><th className="py-2">Department</th><th>Head</th><th>Parent</th><th>Status</th><th></th></tr>
          </thead>
          <tbody>
            {list.map((d) => (
              <tr key={d.id} className="border-t border-border hover:bg-slate-50">
                <td className="py-2">{d.name}</td>
                <td>{d.head?.name || '—'}</td>
                <td>{d.parent?.name || '—'}</td>
                <td>
                  <span className={`badge ${d.status === 'Active' ? 'border-accent text-accent' : 'border-border text-slate-500'}`}>{d.status}</span>
                </td>
                <td>
                  {d.status === 'Active' && (
                    <button className="text-xs text-red-500" onClick={() => deactivate(d.id)}>Deactivate</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Categories() {
  const [list, setList] = useState([]);
  const [name, setName] = useState('');
  const [warranty, setWarranty] = useState('');

  async function load() {
    const d = await api.get('/organization/categories');
    setList(d.categories);
  }
  useEffect(() => { load(); }, []);

  async function create(e) {
    e.preventDefault();
    await api.post('/organization/categories', {
      name,
      extra_fields: warranty ? { warranty_period_months: Number(warranty) } : {}
    });
    setName(''); setWarranty('');
    load();
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <form onSubmit={create} className="card space-y-3">
        <h3 className="font-medium">+ Add Category</h3>
        <div>
          <label className="label">Name</label>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} required placeholder="Electronics" />
        </div>
        <div>
          <label className="label">Warranty period (months, optional)</label>
          <input className="input" type="number" value={warranty} onChange={(e) => setWarranty(e.target.value)} />
        </div>
        <button className="btn-primary w-full">Create</button>
      </form>
      <div className="lg:col-span-2 card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-slate-500 text-left"><tr><th className="py-2">Category</th><th>Extra Fields</th></tr></thead>
          <tbody>
            {list.map((c) => (
              <tr key={c.id} className="border-t border-border/60">
                <td className="py-2">{c.name}</td>
                <td className="text-slate-500">{JSON.stringify(c.extra_fields)}</td>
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
