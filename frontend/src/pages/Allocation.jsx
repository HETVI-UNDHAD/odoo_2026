import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function Allocation() {
  const { employee } = useAuth();
  const role = employee?.role;
  const isEmployee = role === 'Employee';
  const isDeptHead = role === 'Department Head';
  const canAllocate = ['Admin', 'Asset Manager', 'Department Head'].includes(role);
  const canReturn = ['Admin', 'Asset Manager'].includes(role);

  if (isEmployee) return <EmployeeAllocationView employee={employee} />;
  return <ManagerAllocationView employee={employee} isDeptHead={isDeptHead} canReturn={canReturn} />;
}

// ── Employee view ─────────────────────────────────────────────────────────────
function EmployeeAllocationView({ employee }) {
  const [allocations, setAllocations] = useState([]);
  const [employees, setEmployees] = useState([]);

  async function load() {
    // No employee_id param — server scopes to req.user.id automatically
    const d = await api.get('/allocations?status=Active');
    setAllocations(d.allocations || []);
  }

  useEffect(() => {
    load();
    api.get('/organization/employees').then((d) => setEmployees(d.employees));
  }, []);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">My Allocations</h1>
      {allocations.length === 0 && (
        <div className="card text-sm text-slate-500">No assets currently allocated to you.</div>
      )}
      {allocations.map((alloc) => (
        <AllocationCard
          key={alloc.id}
          alloc={alloc}
          employees={employees}
          currentEmployeeId={employee.id}
          onDone={load}
        />
      ))}
    </div>
  );
}

function AllocationCard({ alloc, employees, currentEmployeeId, onDone }) {
  const [showTransfer, setShowTransfer] = useState(false);
  const [showReturn, setShowReturn] = useState(false);
  const [transferTo, setTransferTo] = useState('');
  const [reason, setReason] = useState('');
  const [returnNote, setReturnNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submitTransfer() {
    setBusy(true); setError('');
    try {
      await api.post(`/allocations/${alloc.id}/transfer-request`, { to_employee_id: transferTo, reason });
      setShowTransfer(false); setTransferTo(''); setReason('');
      onDone();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function submitReturnRequest() {
    setBusy(true); setError('');
    try {
      await api.patch(`/allocations/${alloc.id}/return-request`, { notes: returnNote });
      setShowReturn(false); setReturnNote('');
      onDone();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  const asset = alloc.asset;
  return (
    <div className="card max-w-xl space-y-2">
      <div className="flex justify-between items-start">
        <div>
          <div className="font-medium">{asset?.asset_tag} — {asset?.name}</div>
          <div className="text-xs text-slate-500">Allocated {new Date(alloc.created_at).toLocaleDateString()}</div>
          {alloc.expected_return_date && (
            <div className="text-xs text-slate-400">Due {alloc.expected_return_date}</div>
          )}
          {alloc.status === 'Return Requested' && (
            <div className="text-xs text-yellow-600 mt-1">Return requested — awaiting Asset Manager approval</div>
          )}
        </div>
        {alloc.status === 'Active' && (
          <div className="flex gap-2">
            <button className="btn-outline text-xs" onClick={() => { setShowTransfer(!showTransfer); setShowReturn(false); }}>
              Request Transfer
            </button>
            <button className="btn-outline text-xs" onClick={() => { setShowReturn(!showReturn); setShowTransfer(false); }}>
              Request Return
            </button>
          </div>
        )}
      </div>

      {error && <div className="text-xs text-red-500">{error}</div>}

      {showTransfer && (
        <div className="border border-border rounded-lg p-3 space-y-2 text-sm">
          <label className="label">Transfer to</label>
          <select className="input" value={transferTo} onChange={(e) => setTransferTo(e.target.value)}>
            <option value="">— select employee —</option>
            {employees.filter((e) => e.id !== currentEmployeeId).map((e) => (
              <option key={e.id} value={e.id}>{e.name}</option>
            ))}
          </select>
          <label className="label">Reason</label>
          <textarea className="input" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
          <button className="btn-primary" disabled={!transferTo || busy} onClick={submitTransfer}>Submit Transfer Request</button>
        </div>
      )}

      {showReturn && (
        <div className="border border-border rounded-lg p-3 space-y-2 text-sm">
          <label className="label">Return notes (optional)</label>
          <textarea className="input" rows={2} value={returnNote} onChange={(e) => setReturnNote(e.target.value)} />
          <button className="btn-outline" disabled={busy} onClick={submitReturnRequest}>Submit Return Request</button>
        </div>
      )}
    </div>
  );
}

// ── Admin / Asset Manager / Department Head view ──────────────────────────────
function ManagerAllocationView({ employee, isDeptHead, canReturn }) {
  const [allAssets, setAllAssets] = useState([]);
  const [allEmployees, setAllEmployees] = useState([]);
  const [assetId, setAssetId] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [expectedReturn, setExpectedReturn] = useState('');
  const [conflict, setConflict] = useState(null);
  const [error, setError] = useState('');
  const [history, setHistory] = useState([]);
  const [transferTo, setTransferTo] = useState('');
  const [transferReason, setTransferReason] = useState('');
  const [returnRequests, setReturnRequests] = useState([]);
  const [transferRequests, setTransferRequests] = useState([]);

  // Dept Head: assets and employees are already server-scoped, no client filter needed
  const assets = allAssets;
  const employees = isDeptHead
    ? allEmployees.filter((e) => e.department_id === employee?.department_id)
    : allEmployees;

  async function loadReturnRequests() {
    if (!canReturn) return;
    const d = await api.get('/allocations?status=Return Requested');
    setReturnRequests(d.allocations || []);
  }

  async function loadTransferRequests() {
    const d = await api.get('/allocations?status=Transfer Requested');
    setTransferRequests(d.allocations || []);
  }

  useEffect(() => {
    // Dept Head: /assets is server-scoped to their dept; Admin/AM gets all
    api.get('/assets').then((d) => setAllAssets(d.assets || [])).catch(() => {});
    api.get('/organization/employees').then((d) => setAllEmployees(d.employees || []));
    loadReturnRequests();
    loadTransferRequests();
  }, []);

  useEffect(() => {
    setConflict(null); setError('');
    if (assetId) {
      api.get(`/allocations?asset_id=${assetId}`).then((d) => setHistory(d.allocations || []));
    } else {
      setHistory([]);
    }
  }, [assetId]);

  async function allocate(e) {
    e.preventDefault();
    setError(''); setConflict(null);
    try {
      await api.post('/allocations', {
        asset_id: assetId,
        employee_id: employeeId,
        department_id: isDeptHead ? employee?.department_id : undefined,
        expected_return_date: expectedReturn || null
      });
      setEmployeeId(''); setExpectedReturn('');
      api.get(`/allocations?asset_id=${assetId}`).then((d) => setHistory(d.allocations || []));
      api.get('/assets').then((d) => setAllAssets(d.assets || []));
    } catch (err) {
      if (err.status === 409) setConflict(err.payload);
      else setError(err.message);
    }
  }

  async function submitTransferRequest() {
    const active = history.find((h) => h.status === 'Active');
    if (!active) return;
    await api.post(`/allocations/${active.id}/transfer-request`, { to_employee_id: transferTo, reason: transferReason });
    setConflict(null); setTransferTo(''); setTransferReason('');
    api.get(`/allocations?asset_id=${assetId}`).then((d) => setHistory(d.allocations || []));
  }

  async function approveReturn(allocId) {
    await api.patch(`/allocations/${allocId}/return`, { condition_notes: '' });
    loadReturnRequests();
    loadTransferRequests();
    if (assetId) api.get(`/allocations?asset_id=${assetId}`).then((d) => setHistory(d.allocations || []));
    api.get('/assets').then((d) => setAllAssets(d.assets || []));
  }

  async function approveTransfer(allocId) {
    try {
      await api.patch(`/allocations/${allocId}/transfer-approve`);
      loadTransferRequests();
      api.get('/assets').then((d) => setAllAssets(d.assets || []));
    } catch (err) { alert(err.message); }
  }

  async function rejectTransfer(allocId) {
    const reason = prompt('Reason for rejection (optional):');
    if (reason === null) return;
    try {
      await api.patch(`/allocations/${allocId}/transfer-reject`, { reason });
      loadTransferRequests();
    } catch (err) { alert(err.message); }
  }

  const selectedAsset = allAssets.find((a) => a.id === assetId);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Asset Allocation &amp; Transfer</h1>

      {/* Transfer request queue */}
      {transferRequests.length > 0 && (
        <div className="card space-y-2">
          <h3 className="font-medium text-sm">Pending Transfer Requests</h3>
          {transferRequests.map((r) => (
            <div key={r.id} className="flex justify-between items-center text-sm border-b border-border pb-2 last:border-0">
              <div>
                <span className="font-medium">{r.asset?.asset_tag} — {r.asset?.name}</span>
                <span className="text-slate-500 ml-2">held by {r.employee?.name || '—'}</span>
                {r.transfer_reason && (
                  <span className="text-slate-400 ml-2 text-xs">"{r.transfer_reason}"</span>
                )}
              </div>
              <div className="flex gap-2 shrink-0">
                <button className="btn-primary text-xs" onClick={() => approveTransfer(r.id)}>Approve</button>
                <button className="btn-outline text-xs" onClick={() => rejectTransfer(r.id)}>Reject</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {canReturn && returnRequests.length > 0 && (
        <div className="card space-y-2">
          <h3 className="font-medium text-sm">Pending Return Requests</h3>
          {returnRequests.map((r) => (
            <div key={r.id} className="flex justify-between items-center text-sm border-b border-border pb-2">
              <span>{r.asset?.asset_tag} — {r.asset?.name} · requested by {r.employee?.name}</span>
              <button className="btn-primary text-xs" onClick={() => approveReturn(r.id)}>Approve Return</button>
            </div>
          ))}
        </div>
      )}

      <div className="card max-w-xl space-y-3">
        {isDeptHead && (
          <p className="text-xs text-slate-500">Showing assets and employees in your department only.</p>
        )}
        <div>
          <label className="label">Asset</label>
          <select className="input" value={assetId} onChange={(e) => setAssetId(e.target.value)}>
            <option value="">— select asset —</option>
            {assets.map((a) => <option key={a.id} value={a.id}>{a.asset_tag} — {a.name}</option>)}
          </select>
        </div>

        {conflict && (
          <div className="border border-red-200 bg-red-50 text-red-600 text-sm rounded-lg p-3 space-y-2">
            <div>Already allocated ({conflict.message}). Submit a transfer request below.</div>
            <div>
              <label className="label">Transfer to</label>
              <select className="input" value={transferTo} onChange={(e) => setTransferTo(e.target.value)}>
                <option value="">— select employee —</option>
                {allEmployees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Reason</label>
              <textarea className="input" rows={2} value={transferReason} onChange={(e) => setTransferReason(e.target.value)} />
            </div>
            <button className="btn-primary" onClick={submitTransferRequest} disabled={!transferTo}>Submit Request</button>
          </div>
        )}

        {!conflict && (
          <form onSubmit={allocate} className="space-y-3">
            <div>
              <label className="label">To Employee</label>
              <select className="input" value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} required>
                <option value="">— select employee —</option>
                {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Expected Return Date (optional)</label>
              <input type="date" className="input" value={expectedReturn} onChange={(e) => setExpectedReturn(e.target.value)} />
            </div>
            {error && <div className="text-sm text-red-500">{error}</div>}
            <button className="btn-primary" disabled={!assetId}>Allocate</button>
          </form>
        )}
      </div>

      {selectedAsset && (
        <div className="card max-w-xl">
          <h3 className="font-medium mb-2">Allocation History — {selectedAsset.asset_tag}</h3>
          <ul className="text-sm space-y-1 text-slate-600">
            {history.length === 0 && <li>No history yet.</li>}
            {history.map((h) => (
              <li key={h.id} className="flex justify-between border-b border-border pb-1">
                <span>{h.status} — {h.employee?.name || h.department?.name || '—'}</span>
                <span>{new Date(h.created_at).toLocaleDateString()}</span>
              </li>
            ))}
          </ul>
          {canReturn && history.find((h) => h.status === 'Active') && (
            <ReturnAsset allocation={history.find((h) => h.status === 'Active')} onDone={() => {
              api.get(`/allocations?asset_id=${assetId}`).then((d) => setHistory(d.allocations || []));
              api.get('/assets').then((d) => setAllAssets(d.assets || []));
            }} />
          )}
        </div>
      )}
    </div>
  );
}

function ReturnAsset({ allocation, onDone }) {
  const [notes, setNotes] = useState('');
  const [grade, setGrade] = useState('Good');
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    try {
      await api.patch(`/allocations/${allocation.id}/return`, {
        condition_notes: notes,
        condition_grade: grade,
      });
      onDone();
    } catch (err) { alert(err.message); }
    finally { setBusy(false); }
  }

  return (
    <div className="mt-4 pt-3 border-t border-border space-y-2">
      <h4 className="text-sm font-medium">Mark Returned — Check-in</h4>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="label">Condition on return</label>
          <select className="input" value={grade} onChange={(e) => setGrade(e.target.value)}>
            {['New', 'Good', 'Fair', 'Poor', 'Damaged'].map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Notes (optional)</label>
          <input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
      </div>
      <button className="btn-outline" disabled={busy} onClick={submit}>
        {busy ? 'Processing…' : 'Confirm Return'}
      </button>
    </div>
  );
}
