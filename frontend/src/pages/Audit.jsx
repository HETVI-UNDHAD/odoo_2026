import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import Btn, { PlusIcon, LockIcon } from '../components/Btn';

const VERIFY_BADGE = { Pending: 'badge-gray', Verified: 'badge-green', Missing: 'badge-red', Damaged: 'badge-yellow' };

export default function Audit() {
  const { employee } = useAuth();
  const [cycles,      setCycles]      = useState([]);
  const [selected,    setSelected]    = useState(null);
  const [items,       setItems]       = useState([]);
  const [auditors,    setAuditors]    = useState([]);
  const [departments, setDepartments] = useState([]);
  const [employees,   setEmployees]   = useState([]);
  const [showForm,    setShowForm]    = useState(false);
  const isAdmin = employee?.role === 'Admin';

  async function load() {
    const d = await api.get('/audits');
    setCycles(d.audit_cycles || []);
  }
  useEffect(() => {
    load();
    api.get('/organization/departments').then(d => setDepartments(d.departments));
    api.get('/organization/employees').then(d => setEmployees(d.employees));
  }, []);

  async function openCycle(c) {
    setSelected(c);
    const [itemsRes, auditorsRes] = await Promise.all([
      api.get(`/audits/${c.id}/items`),
      api.get(`/audits/${c.id}/auditors`).catch(() => ({ auditor_ids: [] }))
    ]);
    setItems(itemsRes.items || []);
    setAuditors(auditorsRes.auditor_ids || []);
  }

  async function mark(item, status) {
    await api.patch(`/audits/items/${item.id}`, { verification_status: status });
    const d = await api.get(`/audits/${selected.id}/items`);
    setItems(d.items || []);
  }

  async function closeCycle() {
    await api.patch(`/audits/${selected.id}/close`);
    setSelected(null); load();
  }

  const canVerify    = isAdmin || auditors.includes(employee?.id);
  const flaggedCount = items.filter(i => ['Missing', 'Damaged'].includes(i.verification_status)).length;

  return (
    <div className="space-y-6 animate-fadeUp">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-textPrimary">Asset Audit</h1>
          <p className="text-sm text-textSecondary mt-0.5">Manage audit cycles and verify asset locations</p>
        </div>
        {isAdmin && (
          <Btn icon={PlusIcon} onClick={() => setShowForm(true)} ariaLabel="Create new audit cycle">
            New Audit Cycle
          </Btn>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Cycle list */}
        <div className="card space-y-2">
          <h3 className="section-title mb-2">Audit Cycles</h3>
          {cycles.length === 0 && <div className="text-sm text-textSecondary">No audit cycles yet.</div>}
          {cycles.map(c => (
            <button key={c.id} onClick={() => openCycle(c)}
              className={`w-full text-left text-sm px-3 py-3 rounded-[10px] border transition-all duration-150
                ${selected?.id === c.id
                  ? 'border-primary bg-green-50 text-primary'
                  : 'border-border hover:bg-gray-50 text-textPrimary'}`}>
              <div className="font-medium">{c.scope_department?.name || c.scope_location || 'All Assets'}</div>
              <div className="text-xs text-textSecondary mt-0.5">{c.start_date} → {c.end_date}</div>
              <span className={`mt-1 inline-flex ${c.status === 'Open' ? 'badge-green' : 'badge-gray'}`}>{c.status}</span>
            </button>
          ))}
        </div>

        {/* Checklist */}
        {selected && (
          <div className="lg:col-span-2 card">
            <div className="flex justify-between items-center mb-4">
              <h3 className="section-title">Verification Checklist</h3>
              {isAdmin && selected.status === 'Open' && (
                <Btn variant="danger" size="sm" icon={LockIcon} onClick={closeCycle} ariaLabel="Close this audit cycle">
                  Close Cycle
                </Btn>
              )}
            </div>
            {!canVerify && selected.status === 'Open' && (
              <p className="text-xs text-textSecondary mb-3">You are not assigned as an auditor — view only.</p>
            )}
            {flaggedCount > 0 && (
              <div className="mb-4 flex items-center gap-2 bg-yellow-50 border border-yellow-200 text-yellow-700 text-sm rounded-[10px] px-3 py-2">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                {flaggedCount} asset(s) flagged — discrepancy report auto-generated.
              </div>
            )}
            <div className="overflow-x-auto">
              <table>
                <thead>
                  <tr><th>Asset</th><th>Expected Location</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {items.map(i => (
                    <tr key={i.id}>
                      <td className="font-medium text-textPrimary">{i.asset?.asset_tag} — {i.asset?.name}</td>
                      <td className="text-textSecondary">{i.expected_location || '—'}</td>
                      <td>
                        {selected.status === 'Open' && canVerify ? (
                          <div className="flex gap-1">
                            {['Verified', 'Missing', 'Damaged'].map(s => (
                              <button key={s} onClick={() => mark(i, s)}
                                className={`badge cursor-pointer transition-all ${
                                  i.verification_status === s
                                    ? VERIFY_BADGE[s]
                                    : 'badge-gray opacity-60 hover:opacity-100'
                                }`}>{s}</button>
                            ))}
                          </div>
                        ) : (
                          <span className={VERIFY_BADGE[i.verification_status] ?? 'badge-gray'}>
                            {i.verification_status}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {showForm && (
        <NewCycleForm departments={departments} employees={employees}
          onClose={() => setShowForm(false)}
          onCreated={() => { setShowForm(false); load(); }} />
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
    setForm(f => ({
      ...f,
      auditor_ids: f.auditor_ids.includes(id) ? f.auditor_ids.filter(x => x !== id) : [...f.auditor_ids, id]
    }));
  }

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fadeIn"
      onClick={onClose}>
      <form onSubmit={submit} className="card w-full max-w-md space-y-4 animate-fadeUp"
        onClick={e => e.stopPropagation()}>
        <h3 className="section-title">New Audit Cycle</h3>
        <div>
          <label className="label">Scope: Department</label>
          <select className="input" value={form.scope_department_id}
            onChange={e => setForm({ ...form, scope_department_id: e.target.value })}>
            <option value="">— all / by location —</option>
            {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Scope: Location (optional)</label>
          <input className="input" value={form.scope_location}
            onChange={e => setForm({ ...form, scope_location: e.target.value })} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Start Date</label>
            <input type="date" className="input" required value={form.start_date}
              onChange={e => setForm({ ...form, start_date: e.target.value })} />
          </div>
          <div>
            <label className="label">End Date</label>
            <input type="date" className="input" required value={form.end_date}
              onChange={e => setForm({ ...form, end_date: e.target.value })} />
          </div>
        </div>
        <div>
          <label className="label">Assign Auditors</label>
          <div className="max-h-36 overflow-y-auto border border-border rounded-[10px] p-3 space-y-1.5">
            {employees.map(e => (
              <label key={e.id} className="flex items-center gap-2 text-sm text-textPrimary cursor-pointer">
                <input type="checkbox" className="accent-primary w-4 h-4"
                  checked={form.auditor_ids.includes(e.id)} onChange={() => toggleAuditor(e.id)} />
                {e.name}
              </label>
            ))}
          </div>
        </div>
        <div className="flex gap-2 pt-1">
          <Btn type="submit" className="flex-1" ariaLabel="Submit new audit cycle">Create Cycle</Btn>
          <Btn type="button" variant="secondary" className="flex-1" onClick={onClose} ariaLabel="Cancel and close form">Cancel</Btn>
        </div>
      </form>
    </div>
  );
}
