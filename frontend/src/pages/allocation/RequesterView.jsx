import { useEffect, useState } from 'react';
import { api } from '../../api/client';

export default function RequesterView({ employee }) {
  const [allocations, setAllocations]   = useState([]);
  const [employees, setEmployees]       = useState([]);
  const [myRequests, setMyRequests]     = useState([]);
  const [assets, setAssets]             = useState([]);
  const [categories, setCategories]     = useState([]);
  const [showForm, setShowForm]         = useState(false);
  const [form, setForm]                 = useState({ asset_id: '', asset_category_id: '', reason: '' });
  const [formError, setFormError]       = useState('');
  const [busy, setBusy]                 = useState(false);
  const [loading, setLoading]           = useState(true);

  async function load() {
    setLoading(true);
    try {
      const [allocD, reqD] = await Promise.all([
        api.get('/allocations'),
        api.get('/asset-requests'),
      ]);
      setAllocations((allocD.allocations || []).filter((a) => ['Active', 'Return Requested'].includes(a.status)));
      setMyRequests(reqD.requests || []);
    } finally { setLoading(false); }
  }

  useEffect(() => {
    load();
    api.get('/organization/employees').then((d) => setEmployees(d.employees || []));
    api.get('/assets').then((d) => setAssets(d.assets || [])).catch(() => {});
    api.get('/organization/categories').then((d) => setCategories(d.categories || [])).catch(() => {});
  }, []);

  async function submitRequest(e) {
    e.preventDefault();
    setFormError('');
    if (!form.asset_id && !form.asset_category_id) { setFormError('Select a specific asset or a category.'); return; }
    setBusy(true);
    try {
      await api.post('/asset-requests', {
        asset_id: form.asset_id || undefined,
        asset_category_id: form.asset_category_id || undefined,
        reason: form.reason,
      });
      setShowForm(false);
      setForm({ asset_id: '', asset_category_id: '', reason: '' });
      load();
    } catch (err) { setFormError(err.message); }
    finally { setBusy(false); }
  }

  const statusBadge = { Pending: 'text-yellow-600 border-yellow-400', Approved: 'text-green-600 border-green-400', Rejected: 'text-red-500 border-red-400' };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">My Assets &amp; Requests</h1>
        <button className="btn-primary" onClick={() => setShowForm(!showForm)}>+ Request Asset</button>
      </div>

      {showForm && (
        <div className="card max-w-xl space-y-3">
          <h3 className="font-medium text-sm">New Asset Request</h3>
          <form onSubmit={submitRequest} className="space-y-3">
            <div>
              <label className="label">Specific Asset (optional)</label>
              <select className="input" value={form.asset_id} onChange={(e) => setForm({ ...form, asset_id: e.target.value, asset_category_id: '' })}>
                <option value="">— any available asset —</option>
                {assets.filter((a) => a.status === 'Available').map((a) => (
                  <option key={a.id} value={a.id}>{a.asset_tag} — {a.name}</option>
                ))}
              </select>
            </div>
            {!form.asset_id && (
              <div>
                <label className="label">Or select Category</label>
                <select className="input" value={form.asset_category_id} onChange={(e) => setForm({ ...form, asset_category_id: e.target.value })}>
                  <option value="">— select category —</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
            )}
            <div>
              <label className="label">Reason / Justification</label>
              <textarea className="input" rows={3} required value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
            </div>
            {formError && <div className="text-sm text-red-500">{formError}</div>}
            <div className="flex gap-2">
              <button className="btn-primary" disabled={busy || !form.reason}>{busy ? 'Submitting…' : 'Submit Request'}</button>
              <button type="button" className="btn-outline" onClick={() => setShowForm(false)}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      <div className="card space-y-2">
        <h3 className="font-medium text-sm">My Asset Requests</h3>
        {myRequests.length === 0
          ? <p className="text-sm text-slate-400">No asset requests yet.</p>
          : myRequests.map((r) => (
            <div key={r.id} className="flex justify-between items-start text-sm border-b border-border pb-2 last:border-0">
              <div>
                <div className="font-medium">{r.asset ? `${r.asset.asset_tag} — ${r.asset.name}` : r.category?.name || 'Any asset'}</div>
                <div className="text-slate-500 text-xs">{r.reason}</div>
                <div className="text-slate-400 text-xs">{new Date(r.created_at).toLocaleDateString()}</div>
                {r.status === 'Approved' && <div className="text-xs text-green-600 mt-0.5">✓ Asset allocated to you — see below</div>}
                {r.review_notes && <div className="text-xs text-slate-400 italic">{r.review_notes}</div>}
              </div>
              <span className={`badge shrink-0 ${statusBadge[r.status] || ''}`}>{r.status}</span>
            </div>
          ))
        }
      </div>

      <h2 className="font-medium text-sm text-slate-600">Currently Allocated to Me</h2>
      {loading && <div className="card text-sm text-slate-400">Loading…</div>}
      {!loading && allocations.length === 0 && <div className="card text-sm text-slate-500">No assets currently allocated to you.</div>}
      {allocations.map((alloc) => (
        <AllocationCard key={alloc.id} alloc={alloc} employees={employees} currentEmployeeId={employee.id} onDone={load} />
      ))}
    </div>
  );
}

function AllocationCard({ alloc, employees, currentEmployeeId, onDone }) {
  const [showTransfer, setShowTransfer] = useState(false);
  const [showReturn, setShowReturn]     = useState(false);
  const [transferTo, setTransferTo]     = useState('');
  const [reason, setReason]             = useState('');
  const [returnNote, setReturnNote]     = useState('');
  const [busy, setBusy]                 = useState(false);
  const [error, setError]               = useState('');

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
          {alloc.expected_return_date && <div className="text-xs text-slate-400">Due {alloc.expected_return_date}</div>}
          {alloc.status === 'Return Requested' && (
            <div className="text-xs text-yellow-600 mt-1">Return requested — awaiting Asset Manager approval</div>
          )}
        </div>
        {alloc.status === 'Active' && (
          <div className="flex gap-2">
            <button className="btn-outline text-xs" onClick={() => { setShowTransfer(!showTransfer); setShowReturn(false); }}>Request Transfer</button>
            <button className="btn-outline text-xs" onClick={() => { setShowReturn(!showReturn); setShowTransfer(false); }}>Request Return</button>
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
          <button className="btn-primary" disabled={!transferTo || busy} onClick={submitTransfer}>
            {busy ? 'Submitting…' : 'Submit Transfer Request'}
          </button>
        </div>
      )}

      {showReturn && (
        <div className="border border-border rounded-lg p-3 space-y-2 text-sm">
          <label className="label">Return notes (optional)</label>
          <textarea className="input" rows={2} value={returnNote} onChange={(e) => setReturnNote(e.target.value)} />
          <button className="btn-outline" disabled={busy} onClick={submitReturnRequest}>
            {busy ? 'Submitting…' : 'Submit Return Request'}
          </button>
        </div>
      )}
    </div>
  );
}
