import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Modal, Field } from './Assets';

export default function Allocation() {
  const { employee } = useAuth();
  const role       = employee?.role;
  const isEmployee = role === 'Employee';
  const isDeptHead = role === 'Department Head';
  const canReturn  = ['Admin', 'Asset Manager'].includes(role);
  if (isEmployee) return <EmployeeView employee={employee} />;
  return <ManagerView employee={employee} isDeptHead={isDeptHead} canReturn={canReturn} />;
}

/* ── Employee view ────────────────────────────────── */
function EmployeeView({ employee }) {
  const [allocations, setAllocations] = useState([]);
  const [employees,   setEmployees]   = useState([]);

  async function load() {
    const d = await api.get(`/allocations?employee_id=${employee.id}&status=Active`);
    setAllocations(d.allocations || []);
  }
  useEffect(() => {
    load();
    api.get('/organization/employees').then(d => setEmployees(d.employees || []));
  }, []);

  return (
    <div className="space-y-6 animate-fadeUp">
      <div>
        <h1 className="text-2xl font-bold text-[#111827] dark:text-white">My Allocations</h1>
        <p className="text-sm text-[#6B7280] mt-0.5">Assets currently assigned to you</p>
      </div>
      {allocations.length === 0 && (
        <div className="card text-center py-12">
          <p className="text-sm text-[#9CA3AF]">No assets currently allocated to you.</p>
        </div>
      )}
      {allocations.map(alloc => (
        <AllocationCard key={alloc.id} alloc={alloc} employees={employees}
          currentEmployeeId={employee.id} onDone={load} />
      ))}
    </div>
  );
}

function AllocationCard({ alloc, employees, currentEmployeeId, onDone }) {
  const [showTransfer, setShowTransfer] = useState(false);
  const [showReturn,   setShowReturn]   = useState(false);
  const [transferTo,   setTransferTo]   = useState('');
  const [reason,       setReason]       = useState('');
  const [returnNote,   setReturnNote]   = useState('');
  const [busy,         setBusy]         = useState(false);

  async function submitTransfer() {
    setBusy(true);
    try { await api.post(`/allocations/${alloc.id}/transfer-request`, { to_employee_id: transferTo, reason }); onDone(); }
    finally { setBusy(false); setShowTransfer(false); }
  }
  async function submitReturn() {
    setBusy(true);
    try { await api.patch(`/allocations/${alloc.id}/return-request`, { notes: returnNote }); onDone(); }
    finally { setBusy(false); setShowReturn(false); }
  }

  return (
    <div className="card max-w-xl space-y-3">
      <div className="flex justify-between items-start">
        <div>
          <div className="font-bold text-[#111827] dark:text-white">{alloc.asset?.asset_tag} — {alloc.asset?.name}</div>
          <div className="text-xs text-[#6B7280] mt-0.5">Allocated {new Date(alloc.created_at).toLocaleDateString()}</div>
          {alloc.status === 'Return Requested' && (
            <span className="badge badge-yellow mt-1.5 inline-flex">Return requested — awaiting approval</span>
          )}
        </div>
        {alloc.status === 'Active' && (
          <div className="flex gap-2">
            <button className="btn btn-outline" style={{ height: 36, fontSize: 13, padding: '0 14px' }}
              onClick={() => { setShowTransfer(s => !s); setShowReturn(false); }}>Transfer</button>
            <button className="btn btn-secondary" style={{ height: 36, fontSize: 13, padding: '0 14px' }}
              onClick={() => { setShowReturn(s => !s); setShowTransfer(false); }}>Return</button>
          </div>
        )}
      </div>

      {showTransfer && (
        <div className="bg-[#F9FAFB] border border-[#E5E7EB] rounded-[12px] p-4 space-y-3">
          <Field label="Transfer to">
            <select className="input" value={transferTo} onChange={e => setTransferTo(e.target.value)}>
              <option value="">— select employee —</option>
              {employees.filter(e => e.id !== currentEmployeeId).map(e => (
                <option key={e.id} value={e.id}>{e.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Reason">
            <textarea className="input" rows={2} value={reason} onChange={e => setReason(e.target.value)} />
          </Field>
          <button className="btn btn-primary" disabled={!transferTo || busy} onClick={submitTransfer}>
            Submit Transfer Request
          </button>
        </div>
      )}

      {showReturn && (
        <div className="bg-[#F9FAFB] border border-[#E5E7EB] rounded-[12px] p-4 space-y-3">
          <Field label="Return notes (optional)">
            <textarea className="input" rows={2} value={returnNote} onChange={e => setReturnNote(e.target.value)} />
          </Field>
          <button className="btn btn-outline" disabled={busy} onClick={submitReturn}>
            Submit Return Request
          </button>
        </div>
      )}
    </div>
  );
}

/* ── Manager view ─────────────────────────────────── */
function ManagerView({ employee, isDeptHead, canReturn }) {
  const [allAssets,      setAllAssets]      = useState([]);
  const [allEmployees,   setAllEmployees]   = useState([]);
  const [assetId,        setAssetId]        = useState('');
  const [employeeId,     setEmployeeId]     = useState('');
  const [expectedReturn, setExpectedReturn] = useState('');
  const [conflict,       setConflict]       = useState(null);
  const [error,          setError]          = useState('');
  const [history,        setHistory]        = useState([]);
  const [transferTo,     setTransferTo]     = useState('');
  const [transferReason, setTransferReason] = useState('');
  const [returnRequests, setReturnRequests] = useState([]);

  const assets    = isDeptHead && employee?.department_id
    ? allAssets.filter(a => a.department_id === employee.department_id) : allAssets;
  const employees = isDeptHead && employee?.department_id
    ? allEmployees.filter(e => e.department_id === employee.department_id) : allEmployees;

  async function loadReturns() {
    if (!canReturn) return;
    const d = await api.get('/allocations?status=Return Requested');
    setReturnRequests(d.allocations || []);
  }
  useEffect(() => {
    api.get('/assets').then(d => setAllAssets(d.assets || []));
    api.get('/organization/employees').then(d => setAllEmployees(d.employees || []));
    loadReturns();
  }, []);
  useEffect(() => {
    setConflict(null); setError('');
    if (assetId) api.get(`/allocations?asset_id=${assetId}`).then(d => setHistory(d.allocations || []));
    else setHistory([]);
  }, [assetId]);

  async function allocate(e) {
    e.preventDefault(); setError(''); setConflict(null);
    try {
      await api.post('/allocations', { asset_id: assetId, employee_id: employeeId, expected_return_date: expectedReturn || null });
      setEmployeeId(''); setExpectedReturn('');
      api.get(`/allocations?asset_id=${assetId}`).then(d => setHistory(d.allocations || []));
      api.get('/assets').then(d => setAllAssets(d.assets || []));
    } catch (err) {
      if (err.status === 409) setConflict(err.payload);
      else setError(err.message);
    }
  }

  async function submitTransfer() {
    const active = history.find(h => h.status === 'Active');
    if (!active) return;
    await api.post(`/allocations/${active.id}/transfer-request`, { to_employee_id: transferTo, reason: transferReason });
    setConflict(null); setTransferTo(''); setTransferReason('');
    api.get(`/allocations?asset_id=${assetId}`).then(d => setHistory(d.allocations || []));
  }

  async function approveReturn(allocId) {
    await api.patch(`/allocations/${allocId}/return`, { condition_notes: '' });
    loadReturns();
    if (assetId) api.get(`/allocations?asset_id=${assetId}`).then(d => setHistory(d.allocations || []));
    api.get('/assets').then(d => setAllAssets(d.assets || []));
  }

  const selectedAsset = allAssets.find(a => a.id === assetId);

  return (
    <div className="space-y-6 animate-fadeUp">
      <div>
        <h1 className="text-2xl font-bold text-[#111827] dark:text-white">Allocation & Transfer</h1>
        <p className="text-sm text-[#6B7280] mt-0.5">Assign assets to employees and manage transfers</p>
      </div>

      {canReturn && returnRequests.length > 0 && (
        <div className="card">
          <h3 className="section-title mb-4">Pending Return Requests</h3>
          <div className="space-y-2">
            {returnRequests.map(r => (
              <div key={r.id} className="flex justify-between items-center py-2.5 border-b border-[#F3F4F6] last:border-0">
                <span className="text-sm">
                  <span className="font-mono font-bold text-[#111827] dark:text-white">{r.asset?.asset_tag}</span>
                  <span className="text-[#6B7280]"> — {r.asset?.name} · {r.employee?.name}</span>
                </span>
                <button className="btn btn-primary" style={{ height: 34, fontSize: 12, padding: '0 14px' }}
                  onClick={() => approveReturn(r.id)}>Approve Return</button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="card max-w-xl space-y-4">
        {isDeptHead && employee?.department_id && (
          <p className="text-xs text-[#6B7280]">Showing assets and employees in your department only.</p>
        )}
        <Field label="Select Asset">
          <select className="input" value={assetId} onChange={e => setAssetId(e.target.value)}>
            <option value="">— select asset —</option>
            {assets.map(a => <option key={a.id} value={a.id}>{a.asset_tag} — {a.name}</option>)}
          </select>
        </Field>

        {conflict && (
          <div className="bg-red-50 border border-red-200 rounded-[12px] p-4 space-y-3">
            <p className="text-sm text-[#EF4444] font-semibold">Already allocated — submit a transfer request instead.</p>
            <Field label="Transfer to">
              <select className="input" value={transferTo} onChange={e => setTransferTo(e.target.value)}>
                <option value="">— select employee —</option>
                {allEmployees.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
              </select>
            </Field>
            <Field label="Reason">
              <textarea className="input" rows={2} value={transferReason} onChange={e => setTransferReason(e.target.value)} />
            </Field>
            <button className="btn btn-primary" onClick={submitTransfer} disabled={!transferTo}>
              Submit Transfer Request
            </button>
          </div>
        )}

        {!conflict && (
          <form onSubmit={allocate} className="space-y-4">
            <Field label="To Employee">
              <select className="input" value={employeeId} onChange={e => setEmployeeId(e.target.value)} required>
                <option value="">— select employee —</option>
                {employees.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
              </select>
            </Field>
            <Field label="Expected Return Date (optional)">
              <input type="date" className="input" value={expectedReturn} onChange={e => setExpectedReturn(e.target.value)} />
            </Field>
            {error && <div className="text-sm text-[#EF4444] bg-red-50 border border-red-200 rounded-[10px] px-3 py-2">{error}</div>}
            <button className="btn btn-primary" disabled={!assetId}>Allocate Asset</button>
          </form>
        )}
      </div>

      {selectedAsset && (
        <div className="card max-w-xl">
          <h3 className="section-title mb-3">Allocation History — {selectedAsset.asset_tag}</h3>
          <ul className="space-y-1.5 text-sm">
            {history.length === 0 && <li className="text-[#9CA3AF]">No history yet.</li>}
            {history.map(h => (
              <li key={h.id} className="flex justify-between py-1.5 border-b border-[#F3F4F6] last:border-0">
                <span>{h.status} — {h.employee?.name || h.department?.name || '—'}</span>
                <span className="text-[#9CA3AF]">{new Date(h.created_at).toLocaleDateString()}</span>
              </li>
            ))}
          </ul>
          {canReturn && history.find(h => h.status === 'Active') && (
            <ReturnAsset allocation={history.find(h => h.status === 'Active')} onDone={() => {
              api.get(`/allocations?asset_id=${assetId}`).then(d => setHistory(d.allocations || []));
              api.get('/assets').then(d => setAllAssets(d.assets || []));
            }} />
          )}
        </div>
      )}
    </div>
  );
}

function ReturnAsset({ allocation, onDone }) {
  const [notes, setNotes] = useState('');
  async function submit() {
    await api.patch(`/allocations/${allocation.id}/return`, { condition_notes: notes });
    setNotes(''); onDone();
  }
  return (
    <div className="mt-4 pt-4 border-t border-[#E5E7EB] space-y-3">
      <Field label="Mark returned — condition notes">
        <textarea className="input" rows={2} value={notes} onChange={e => setNotes(e.target.value)} />
      </Field>
      <button className="btn btn-outline" onClick={submit}>Mark Returned</button>
    </div>
  );
}
