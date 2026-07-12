import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function Audit() {
  const { employee } = useAuth();
  const [cycles, setCycles] = useState([]);
  const [selected, setSelected] = useState(null);
  const [items, setItems] = useState([]);
  const [auditors, setAuditors] = useState([]); // auditor ids for selected cycle
  const [departments, setDepartments] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const isAdmin = employee?.role === 'Admin';

  async function load() {
    const d = await api.get('/audits');
    setCycles(d.audit_cycles);
  }
  useEffect(() => {
    load();
    api.get('/organization/departments').then((d) => setDepartments(d.departments));
    api.get('/organization/employees').then((d) => setEmployees(d.employees));
  }, []);

  async function openCycle(c) {
    setSelected(c);
    const [itemsRes, auditorsRes] = await Promise.all([
      api.get(`/audits/${c.id}/items`),
      api.get(`/audits/${c.id}/auditors`).catch(() => ({ auditor_ids: [] }))
    ]);
    setItems(itemsRes.items);
    setAuditors(auditorsRes.auditor_ids || []);
  }

  async function mark(item, status) {
    await api.patch(`/audits/items/${item.id}`, { verification_status: status });
    const d = await api.get(`/audits/${selected.id}/items`);
    setItems(d.items);
  }

  async function closeCycle() {
    await api.patch(`/audits/${selected.id}/close`);
    setSelected(null);
    load();
  }

  // Can verify if Admin OR is an assigned auditor for this cycle
  const canVerify = isAdmin || auditors.includes(employee?.id);
  const flaggedCount = items.filter((i) => ['Missing', 'Damaged'].includes(i.verification_status)).length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Asset Audit</h1>
        {isAdmin && <button className="btn-primary" onClick={() => setShowForm(true)}>+ New Audit Cycle</button>}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="card space-y-2">
          <h3 className="font-medium mb-1">Audit Cycles</h3>
          {cycles.map((c) => (
            <button
              key={c.id}
              onClick={() => openCycle(c)}
              className={`w-full text-left text-sm px-2 py-2 rounded-lg border ${selected?.id === c.id ? 'border-accent' : 'border-border'} hover:bg-slate-50`}
            >
              <div>{c.scope_department?.name || c.scope_location || 'All'} — {c.start_date} to {c.end_date}</div>
              <div className="text-xs text-slate-500">{c.status}</div>
            </button>
          ))}
          {cycles.length === 0 && <div className="text-sm text-slate-500">No audit cycles yet.</div>}
        </div>

        {selected && (
          <div className="lg:col-span-2 card">
            <div className="flex justify-between items-center mb-3">
              <h3 className="font-medium">Verification Checklist</h3>
              {isAdmin && selected.status === 'Open' && (
                <button className="btn-outline" onClick={closeCycle}>Close Audit Cycle</button>
              )}
            </div>
            {!canVerify && selected.status === 'Open' && (
              <p className="text-xs text-slate-500 mb-2">You are not assigned as an auditor for this cycle — view only.</p>
            )}
            <table className="w-full text-sm">
              <thead className="text-slate-500 text-left"><tr><th className="py-1">Asset</th><th>Expected Location</th><th>Verification</th></tr></thead>
              <tbody>
                {items.map((i) => (
                  <tr key={i.id} className="border-t border-border/60">
                    <td className="py-2">{i.asset?.asset_tag} — {i.asset?.name}</td>
                    <td>{i.expected_location || '—'}</td>
                    <td>
                      {selected.status === 'Open' && canVerify ? (
                        <div className="flex gap-1">
                          {['Verified', 'Missing', 'Damaged'].map((s) => (
                            <button
                              key={s}
                              onClick={() => mark(i, s)}
                              className={`badge ${i.verification_status === s ? 'border-accent text-accent' : 'border-border text-slate-500'}`}
                            >
                              {s}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <span className="badge border-border text-slate-500">{i.verification_status}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {flaggedCount > 0 && (
              <div className="mt-3 text-sm bg-yellow-50 border border-yellow-300 text-yellow-700 rounded-lg p-2">
                {flaggedCount} asset(s) flagged — discrepancy report auto-generated.
              </div>
            )}
          </div>
        )}
      </div>

      {showForm && (
        <NewCycleForm
          departments={departments}
          employees={employees}
          onClose={() => setShowForm(false)}
          onCreated={() => { setShowForm(false); load(); }}
        />
      )}
    </div>
  );
}

function NewCycleForm({ departments, employees, onClose, onCreated }) {
  const [form, setForm] = useState({ scope_department_id: '', scope_location: '', start_date: '', end_date: '', auditor_ids: [] });

  async function submit(e) {
    e.preventDefault();
    await api.post('/audits', { ...form, scope_department_id: form.scope_department_id || null });
    onCreated();
  }

  function toggleAuditor(id) {
    setForm((f) => ({
      ...f,
      auditor_ids: f.auditor_ids.includes(id) ? f.auditor_ids.filter((x) => x !== id) : [...f.auditor_ids, id]
    }));
  }

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <form onSubmit={submit} className="card w-full max-w-md space-y-3" onClick={(e) => e.stopPropagation()}>
        <h3 className="font-medium">New Audit Cycle</h3>
        <div>
          <label className="label">Scope: Department</label>
          <select className="input" value={form.scope_department_id} onChange={(e) => setForm({ ...form, scope_department_id: e.target.value })}>
            <option value="">— all / by location —</option>
            {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Scope: Location (optional)</label>
          <input className="input" value={form.scope_location} onChange={(e) => setForm({ ...form, scope_location: e.target.value })} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Start Date</label><input type="date" className="input" required value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} /></div>
          <div><label className="label">End Date</label><input type="date" className="input" required value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} /></div>
        </div>
        <div>
          <label className="label">Assign Auditors</label>
          <div className="max-h-32 overflow-y-auto border border-border rounded-lg p-2 space-y-1">
            {employees.map((e) => (
              <label key={e.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={form.auditor_ids.includes(e.id)} onChange={() => toggleAuditor(e.id)} />
                {e.name}
              </label>
            ))}
          </div>
        </div>
        <div className="flex gap-2 pt-2">
          <button className="btn-primary flex-1">Create Cycle</button>
          <button type="button" className="btn-outline flex-1" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </div>
  );
}
