import { useEffect, useState } from 'react';
import { api } from '../../api/client';
import PendingQueues from './PendingQueues';

const STATUS_STYLE = {
  Active:               'text-green-700 bg-green-50 border-green-200',
  'Transfer Requested': 'text-yellow-700 bg-yellow-50 border-yellow-200',
  'Return Requested':   'text-orange-700 bg-orange-50 border-orange-200',
  Returned:             'text-slate-500 bg-slate-50 border-slate-200',
};

export default function ManagerAllocationView({ canReturn, isAssetManager }) {
  const [allAssets, setAllAssets]           = useState([]);
  const [allEmployees, setAllEmployees]     = useState([]);
  const [loading, setLoading]               = useState(true);

  // allocate form
  const [assetId, setAssetId]               = useState('');
  const [employeeId, setEmployeeId]         = useState('');
  const [expectedReturn, setExpectedReturn] = useState('');
  const [allocError, setAllocError]         = useState('');
  const [allocBusy, setAllocBusy]           = useState(false);
  const [allocSuccess, setAllocSuccess]     = useState('');

  // history + transfer
  const [history, setHistory]               = useState([]);
  const [histLoading, setHistLoading]       = useState(false);
  const [transferTo, setTransferTo]         = useState('');
  const [transferReason, setTransferReason] = useState('');
  const [transferBusy, setTransferBusy]     = useState(false);
  const [transferError, setTransferError]   = useState('');

  // pending queues
  const [assetRequests, setAssetRequests]       = useState([]);
  const [transferRequests, setTransferRequests] = useState([]);
  const [returnRequests, setReturnRequests]     = useState([]);

  const activeAllocation = history.find((h) => ['Active', 'Transfer Requested'].includes(h.status));
  const selectedAsset    = allAssets.find((a) => a.id === assetId);

  async function loadBase() {
    setLoading(true);
    try {
      const [assetsD, empD] = await Promise.all([
        api.get('/assets').catch(() => ({ assets: [] })),
        api.get('/organization/employees'),
      ]);
      setAllAssets(assetsD.assets || []);
      setAllEmployees(empD.employees || []);
    } finally { setLoading(false); }
  }

  async function loadQueues() {
    const calls = [
      api.get('/allocations?status=Transfer Requested'),
    ];
    if (canReturn) calls.push(api.get('/allocations?status=Return Requested'));
    if (isAssetManager) calls.push(api.get('/asset-requests'));

    const [transferD, ...rest] = await Promise.all(calls);
    setTransferRequests(transferD.allocations || []);
    if (canReturn && rest[0]) setReturnRequests(rest[0].allocations || []);
    if (isAssetManager) {
      const reqD = rest[canReturn ? 1 : 0];
      setAssetRequests((reqD?.requests || []).filter((r) => r.status === 'Pending'));
    }
  }

  useEffect(() => {
    loadBase();
    loadQueues();
  }, []);

  useEffect(() => {
    setAllocError(''); setTransferTo(''); setTransferReason(''); setTransferError('');
    if (!assetId) { setHistory([]); return; }
    setHistLoading(true);
    api.get(`/allocations?asset_id=${assetId}`)
      .then((d) => setHistory(d.allocations || []))
      .finally(() => setHistLoading(false));
  }, [assetId]);

  async function allocate(e) {
    e.preventDefault();
    setAllocError(''); setAllocSuccess('');
    setAllocBusy(true);
    try {
      await api.post('/allocations', {
        asset_id: assetId,
        employee_id: employeeId,
        expected_return_date: expectedReturn || null,
      });
      setEmployeeId(''); setExpectedReturn('');
      setAllocSuccess('Asset allocated successfully.');
      setTimeout(() => setAllocSuccess(''), 3000);
      const [histD, assetsD] = await Promise.all([
        api.get(`/allocations?asset_id=${assetId}`),
        api.get('/assets').catch(() => ({ assets: [] })),
      ]);
      setHistory(histD.allocations || []);
      setAllAssets(assetsD.assets || []);
    } catch (err) { setAllocError(err.message); }
    finally { setAllocBusy(false); }
  }

  async function submitTransfer() {
    if (!activeAllocation || !transferTo) return;
    setTransferBusy(true); setTransferError('');
    try {
      await api.post(`/allocations/${activeAllocation.id}/transfer-request`, {
        to_employee_id: transferTo,
        reason: transferReason,
      });
      setTransferTo(''); setTransferReason('');
      const [histD] = await Promise.all([
        api.get(`/allocations?asset_id=${assetId}`),
        loadQueues(),
      ]);
      setHistory(histD.allocations || []);
    } catch (err) { setTransferError(err.message); }
    finally { setTransferBusy(false); }
  }

  function refreshAll() {
    loadQueues();
    api.get('/assets').catch(() => ({ assets: [] })).then((d) => setAllAssets(d.assets || []));
    if (assetId) {
      api.get(`/allocations?asset_id=${assetId}`).then((d) => setHistory(d.allocations || []));
    }
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Asset Allocation &amp; Transfer</h1>

      <PendingQueues
        assetRequests={assetRequests}
        transferRequests={transferRequests}
        returnRequests={returnRequests}
        isAssetManager={isAssetManager}
        canReturn={canReturn}
        onRefresh={refreshAll}
      />

      {/* ── Allocate / Transfer panel ── */}
      <div className="card max-w-xl space-y-3">
        <h3 className="font-medium text-sm">Allocate Asset</h3>

        <div>
          <label className="label">Asset</label>
          {loading
            ? <div className="input text-slate-400">Loading assets…</div>
            : (
              <select className="input" value={assetId} onChange={(e) => setAssetId(e.target.value)}>
                <option value="">— select asset —</option>
                {allAssets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.asset_tag} — {a.name}
                    {a.status !== 'Available' ? ` (${a.status})` : ''}
                  </option>
                ))}
              </select>
            )
          }
        </div>

        {/* Already allocated — show red alert + transfer form */}
        {assetId && activeAllocation && (
          <div className="border border-red-300 bg-red-50 rounded-lg p-4 space-y-3">
            <div className="flex items-start gap-2">
              <span className="text-red-500 text-lg leading-none">⚠</span>
              <div>
                <div className="text-sm font-semibold text-red-700">Direct re-allocation not allowed</div>
                <div className="text-sm text-red-600 mt-0.5">
                  <span className="font-medium">{selectedAsset?.asset_tag}</span> is currently assigned to{' '}
                  <span className="font-medium">{activeAllocation.employee?.name || 'another user'}</span>
                  {activeAllocation.employee?.department?.name && (
                    <span> ({activeAllocation.employee.department.name})</span>
                  )}. Submit a transfer request to reassign.
                </div>
              </div>
            </div>

            {activeAllocation.status === 'Transfer Requested' ? (
              <div className="text-sm text-yellow-700 bg-yellow-50 border border-yellow-200 rounded p-2">
                A transfer request is already pending for this asset.
              </div>
            ) : (
              <div className="space-y-2">
                <div>
                  <label className="label">Transfer to Employee</label>
                  <select className="input" value={transferTo} onChange={(e) => setTransferTo(e.target.value)}>
                    <option value="">— select employee —</option>
                    {allEmployees.filter((e) => e.id !== activeAllocation.employee_id).map((e) => (
                      <option key={e.id} value={e.id}>{e.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">Reason for Transfer</label>
                  <textarea
                    className="input" rows={2}
                    placeholder="Explain why this asset needs to be transferred…"
                    value={transferReason}
                    onChange={(e) => setTransferReason(e.target.value)}
                  />
                </div>
                {transferError && <div className="text-sm text-red-500">{transferError}</div>}
                <button className="btn-primary" disabled={!transferTo || transferBusy} onClick={submitTransfer}>
                  {transferBusy ? 'Submitting…' : 'Submit Transfer Request'}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Available — show allocate form */}
        {(!assetId || !activeAllocation) && (
          <form onSubmit={allocate} className="space-y-3">
            <div>
              <label className="label">To Employee</label>
              {loading
                ? <div className="input text-slate-400">Loading employees…</div>
                : (
                  <select className="input" value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} required>
                    <option value="">— select employee —</option>
                    {allEmployees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
                  </select>
                )
              }
            </div>
            <div>
              <label className="label">Expected Return Date (optional)</label>
              <input type="date" className="input" value={expectedReturn} onChange={(e) => setExpectedReturn(e.target.value)} />
            </div>
            {allocError  && <div className="text-sm text-red-500">{allocError}</div>}
            {allocSuccess && <div className="text-sm text-green-600">{allocSuccess}</div>}
            <button className="btn-primary" disabled={!assetId || !employeeId || allocBusy}>
              {allocBusy ? 'Allocating…' : 'Allocate'}
            </button>
          </form>
        )}
      </div>

      {/* ── Allocation History ── */}
      {assetId && (
        <div className="card max-w-xl">
          <h3 className="font-medium mb-3">Allocation History — {selectedAsset?.asset_tag || '…'}</h3>
          {histLoading && <p className="text-sm text-slate-400">Loading history…</p>}
          {!histLoading && history.length === 0 && <p className="text-sm text-slate-500">No history yet.</p>}
          <ul className="text-sm space-y-2">
            {history.map((h) => (
              <li key={h.id} className="flex justify-between items-start border-b border-border pb-2 last:border-0">
                <div>
                  <div className="font-medium text-slate-800">{h.employee?.name || h.department?.name || '—'}</div>
                  <div className="text-xs text-slate-400">
                    Allocated {new Date(h.created_at).toLocaleDateString()}
                    {h.actual_return_date && ` · Returned ${new Date(h.actual_return_date).toLocaleDateString()}`}
                  </div>
                </div>
                <span className={`text-xs border rounded-full px-2 py-0.5 shrink-0 ${STATUS_STYLE[h.status] || 'text-slate-600 bg-slate-50 border-slate-200'}`}>
                  {h.status}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
