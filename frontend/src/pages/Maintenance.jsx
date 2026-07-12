import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Modal } from './Assets';

const COLUMNS = ['Pending', 'Approved', 'Technician Assigned', 'In Progress', 'Resolved'];

// ── Inline modal for reject / resolve that need a text input ─────────────────
function TextInputModal({ title, label, confirmLabel, onConfirm, onClose }) {
  const [value, setValue] = useState('');
  const [busy, setBusy]   = useState(false);
  async function go() {
    setBusy(true);
    await onConfirm(value);
    setBusy(false);
  }
  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-sm space-y-3" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between items-center">
          <h3 className="font-semibold">{title}</h3>
          <button className="text-slate-400 hover:text-slate-600" onClick={onClose}>✕</button>
        </div>
        <div>
          <label className="label">{label}</label>
          <textarea className="input" rows={3} value={value} onChange={(e) => setValue(e.target.value)} />
        </div>
        <div className="flex gap-2">
          <button className="btn-primary flex-1" disabled={busy} onClick={go}>{busy ? 'Saving…' : confirmLabel}</button>
          <button className="btn-outline flex-1" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  );
}

export default function Maintenance() {
  const { employee } = useAuth();
  const role       = employee?.role;
  const canManage  = ['Admin', 'Asset Manager', 'Department Head'].includes(role);
  const canAction  = ['Admin', 'Asset Manager'].includes(role);
  const isEmployee = role === 'Employee';

  const [requests, setRequests] = useState([]);
  const [assets, setAssets]     = useState([]);
  const [loading, setLoading]   = useState(true);
  const [showForm, setShowForm] = useState(false);

  // modal state: { req, action } where action = 'reject' | 'resolve'
  const [actionModal, setActionModal] = useState(null);

  async function load() {
    setLoading(true);
    try {
      const d = await api.get('/maintenance');
      setRequests(d.requests || []);
    } finally { setLoading(false); }
  }

  useEffect(() => {
    load();
    if (isEmployee) {
      api.get('/allocations?status=Active').then((d) =>
        setAssets((d.allocations || []).map((a) => a.asset).filter(Boolean))
      );
    } else if (role === 'Department Head') {
      api.get('/allocations?status=Active').then((d) =>
        setAssets((d.allocations || []).map((a) => a.asset).filter(Boolean))
      );
    } else {
      api.get('/assets').then((d) => setAssets(d.assets || [])).catch(() => setAssets([]));
    }
  }, []);

  async function advance(req, action, payload = {}) {
    try {
      await api.patch(`/maintenance/${req.id}/${action}`, payload);
      load();
    } catch (err) {
      // surface error inline — no alert()
      console.error(err.message);
    }
  }

  const visibleRequests = isEmployee ? requests.filter((r) => r.raised_by === employee?.id) : requests;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">
          {isEmployee ? 'My Maintenance Requests' : 'Maintenance Management'}
        </h1>
        <button
          className="btn-primary"
          onClick={() => setShowForm(true)}
          disabled={isEmployee && assets.length === 0}
          title={isEmployee && assets.length === 0 ? 'You must have an allocated asset to raise a request' : ''}
        >
          + Raise Request
        </button>
      </div>

      {loading && <div className="card text-sm text-slate-400">Loading…</div>}

      {!loading && isEmployee && (
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          {COLUMNS.map((col) => (
            <div key={col} className="card">
              <h3 className="text-xs font-medium text-slate-500 mb-2">{col}</h3>
              <div className="space-y-2">
                {visibleRequests.filter((r) => r.status === col).map((r) => (
                  <div key={r.id} className="border border-border rounded-lg p-2 text-xs space-y-1">
                    <div className="font-medium">{r.asset?.asset_tag}</div>
                    <div className="text-slate-500">{r.issue_description}</div>
                    <div className="text-slate-400">{r.priority} priority</div>
                    {r.raised_by_employee && <div className="text-slate-400">by {r.raised_by_employee.name}</div>}
                  </div>
                ))}
                {visibleRequests.filter((r) => r.status === col).length === 0 && (
                  <p className="text-xs text-slate-300">Empty</p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && !isEmployee && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
            {COLUMNS.map((col) => (
              <div key={col} className="card">
                <h3 className="text-xs font-medium text-slate-500 mb-2">{col}</h3>
                <div className="space-y-2">
                  {visibleRequests.filter((r) => r.status === col).map((r) => (
                    <div key={r.id} className="border border-border rounded-lg p-2 text-xs space-y-1">
                      <div className="font-medium">{r.asset?.asset_tag}</div>
                      <div className="text-slate-500">{r.issue_description}</div>
                      <div className="text-slate-400">{r.priority} priority</div>
                      {r.raised_by_employee && <div className="text-slate-400">by {r.raised_by_employee.name}</div>}

                      {canAction && col === 'Pending' && (
                        <div className="flex gap-1 pt-1">
                          <button className="btn-primary py-0.5 px-2 text-xs" onClick={() => advance(r, 'approve')}>Approve</button>
                          <button className="btn-outline py-0.5 px-2 text-xs" onClick={() => setActionModal({ req: r, action: 'reject' })}>Reject</button>
                        </div>
                      )}
                      {canAction && col === 'Approved' && (
                        <TechnicianAssign onAssign={(name) => advance(r, 'assign-technician', { technician_name: name })} />
                      )}
                      {canAction && col === 'Technician Assigned' && (
                        <button className="btn-outline py-0.5 px-2 text-xs" onClick={() => advance(r, 'start-progress')}>Start Progress</button>
                      )}
                      {canAction && col === 'In Progress' && (
                        <button className="btn-primary py-0.5 px-2 text-xs" onClick={() => setActionModal({ req: r, action: 'resolve' })}>Mark Resolved</button>
                      )}
                    </div>
                  ))}
                  {visibleRequests.filter((r) => r.status === col).length === 0 && (
                    <p className="text-xs text-slate-300">Empty</p>
                  )}
                </div>
              </div>
            ))}
          </div>
          <p className="text-xs text-slate-500">Approving moves the asset to Under Maintenance; resolving returns it to Available.</p>
        </>
      )}

      {showForm && (
        <RaiseRequestModal
          assets={assets}
          onClose={() => setShowForm(false)}
          onCreated={() => { setShowForm(false); load(); }}
        />
      )}

      {actionModal?.action === 'reject' && (
        <TextInputModal
          title="Reject Maintenance Request"
          label="Reason for rejection"
          confirmLabel="Confirm Reject"
          onConfirm={async (reason) => {
            await advance(actionModal.req, 'reject', { reason });
            setActionModal(null);
          }}
          onClose={() => setActionModal(null)}
        />
      )}

      {actionModal?.action === 'resolve' && (
        <TextInputModal
          title="Mark Resolved"
          label="Resolution notes (what was done)"
          confirmLabel="Mark Resolved"
          onConfirm={async (notes) => {
            await advance(actionModal.req, 'resolve', { resolution_notes: notes });
            setActionModal(null);
          }}
          onClose={() => setActionModal(null)}
        />
      )}
    </div>
  );
}

function TechnicianAssign({ onAssign }) {
  const [name, setName] = useState('');
  return (
    <div className="flex gap-1 pt-1">
      <input className="input py-0.5 px-1 text-xs" placeholder="Technician name" value={name} onChange={(e) => setName(e.target.value)} />
      <button className="btn-outline py-0.5 px-2 text-xs" onClick={() => name && onAssign(name)}>Assign</button>
    </div>
  );
}

function RaiseRequestModal({ assets, onClose, onCreated }) {
  const [form, setForm] = useState({ asset_id: '', issue_description: '', priority: 'Medium' });
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    setError('');
    try {
      await api.post('/maintenance', form);
      onCreated();
    } catch (err) { setError(err.message); }
  }

  return (
    <Modal title="Raise Maintenance Request" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <div>
          <label className="label">Asset</label>
          <select className="input" required value={form.asset_id} onChange={(e) => setForm({ ...form, asset_id: e.target.value })}>
            <option value="">— select asset —</option>
            {assets.map((a) => <option key={a.id} value={a.id}>{a.asset_tag} — {a.name}</option>)}
          </select>
          {assets.length === 0 && <p className="text-xs text-slate-400 mt-1">No assets available.</p>}
        </div>
        <div>
          <label className="label">Describe the issue</label>
          <textarea className="input" rows={3} required value={form.issue_description} onChange={(e) => setForm({ ...form, issue_description: e.target.value })} />
        </div>
        <div>
          <label className="label">Priority</label>
          <select className="input" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
            {['Low', 'Medium', 'High', 'Critical'].map((p) => <option key={p}>{p}</option>)}
          </select>
        </div>
        {error && <div className="text-sm text-red-500">{error}</div>}
        <button className="btn-primary w-full">Submit Request</button>
      </form>
    </Modal>
  );
}
