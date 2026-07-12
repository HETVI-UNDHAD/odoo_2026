import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Modal } from './Assets';

const COLUMNS = ['Pending', 'Approved', 'Technician Assigned', 'In Progress', 'Resolved'];

const COL_META = {
  Pending:               { dot: 'bg-yellow-400', bg: 'bg-yellow-50',  border: 'border-yellow-200' },
  Approved:              { dot: 'bg-blue-400',   bg: 'bg-blue-50',    border: 'border-blue-200'   },
  'Technician Assigned': { dot: 'bg-purple-400', bg: 'bg-purple-50',  border: 'border-purple-200' },
  'In Progress':         { dot: 'bg-orange-400', bg: 'bg-orange-50',  border: 'border-orange-200' },
  Resolved:              { dot: 'bg-green-400',  bg: 'bg-green-50',   border: 'border-green-200'  },
};

const PRIORITY_BADGE = {
  Low:      'badge-gray',
  Medium:   'badge-blue',
  High:     'badge-yellow',
  Critical: 'badge-red',
};

function TextInputModal({ title, label, confirmLabel, onConfirm, onClose }) {
  const [value, setValue] = useState('');
  const [busy, setBusy]   = useState(false);
  async function go() {
    setBusy(true);
    await onConfirm(value);
    setBusy(false);
  }
  return (
    <div className="fixed inset-0 bg-green-950/30 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fadeIn" onClick={onClose}>
      <div className="card w-full max-w-sm animate-fadeUp" onClick={e => e.stopPropagation()}>
        <div className="flex justify-between items-center mb-4">
          <h3 className="section-title">{title}</h3>
          <button className="btn-icon" onClick={onClose}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
          </button>
        </div>
        <div className="mb-4">
          <label className="label">{label}</label>
          <textarea className="input mt-1" rows={3} value={value} onChange={e => setValue(e.target.value)} />
        </div>
        <div className="flex gap-2">
          <button className="btn btn-primary flex-1" disabled={busy} onClick={go}>{busy ? 'Saving…' : confirmLabel}</button>
          <button className="btn btn-secondary flex-1" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  );
}

export default function Maintenance() {
  const { employee } = useAuth();
  const role       = employee?.role;
  const canAction  = ['Admin', 'Asset Manager'].includes(role);
  const isEmployee = role === 'Employee';

  const [requests, setRequests]   = useState([]);
  const [assets, setAssets]       = useState([]);
  const [loading, setLoading]     = useState(true);
  const [showForm, setShowForm]   = useState(false);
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
    if (isEmployee || role === 'Department Head') {
      api.get('/allocations?status=Active').then(d =>
        setAssets((d.allocations || []).map(a => a.asset).filter(Boolean))
      );
    } else {
      api.get('/assets').then(d => setAssets(d.assets || [])).catch(() => setAssets([]));
    }
  }, []);

  async function advance(req, action, payload = {}) {
    try {
      await api.patch(`/maintenance/${req.id}/${action}`, payload);
      load();
    } catch (err) { console.error(err.message); }
  }

  const visibleRequests = isEmployee ? requests.filter(r => r.raised_by === employee?.id) : requests;

  return (
    <div className="space-y-6 animate-fadeUp">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-textPrimary">
            {isEmployee ? 'My Maintenance Requests' : 'Maintenance Management'}
          </h1>
          <p className="text-sm text-textSecondary mt-0.5">Track and manage asset maintenance requests</p>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => setShowForm(true)}
          disabled={isEmployee && assets.length === 0}
          title={isEmployee && assets.length === 0 ? 'You must have an allocated asset to raise a request' : ''}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M12 5v14M5 12h14"/></svg>
          Raise Request
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Total Requests', value: visibleRequests.length,                                          color: '#111827' },
          { label: 'Resolved',       value: visibleRequests.filter(r => r.status === 'Resolved').length,     color: '#16A34A' },
          { label: 'Critical Open',  value: visibleRequests.filter(r => r.priority === 'Critical' && r.status !== 'Resolved').length, color: '#EF4444' },
        ].map(s => (
          <div key={s.label} className="card py-4 text-center">
            <div className="text-2xl font-bold" style={{ color: s.color }}>{s.value}</div>
            <div className="text-xs text-textSecondary mt-1">{s.label}</div>
          </div>
        ))}
      </div>

      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          {COLUMNS.map(c => <div key={c} className="skeleton h-48 rounded-[18px]" />)}
        </div>
      )}

      {/* Kanban */}
      {!loading && (
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          {COLUMNS.map(col => {
            const cards = visibleRequests.filter(r => r.status === col);
            const meta  = COL_META[col];
            return (
              <div key={col} className="flex flex-col gap-3">
                {/* Column header */}
                <div className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border ${meta.bg} ${meta.border}`}>
                  <span className={`w-2 h-2 rounded-full shrink-0 ${meta.dot}`} />
                  <span className="text-xs font-semibold text-textPrimary flex-1 truncate">{col}</span>
                  <span className="text-xs font-bold text-textSecondary bg-white/80 rounded-full px-1.5 py-0.5 min-w-[20px] text-center">
                    {cards.length}
                  </span>
                </div>

                {/* Cards */}
                <div className="space-y-2">
                  {cards.length === 0 && (
                    <div className="text-xs text-textSecondary text-center py-8 border-2 border-dashed border-border rounded-xl">
                      No items
                    </div>
                  )}
                  {cards.map(r => (
                    <div key={r.id} className="card p-3 space-y-2.5 hover:shadow-cardHover hover:border-green-200 transition-all duration-200" style={{ padding: 14 }}>
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono text-xs font-bold text-textPrimary">{r.asset?.asset_tag}</span>
                        <span className={`badge ${PRIORITY_BADGE[r.priority] || 'badge-gray'}`}>{r.priority}</span>
                      </div>
                      <p className="text-xs text-textSecondary line-clamp-2 leading-relaxed">{r.issue_description}</p>
                      {r.raised_by_employee && (
                        <p className="text-xs text-textSecondary">
                          <span className="font-medium text-textPrimary">By:</span> {r.raised_by_employee.name}
                        </p>
                      )}
                      {r.technician_name && (
                        <p className="text-xs text-textSecondary">
                          <span className="font-medium text-textPrimary">Tech:</span> {r.technician_name}
                        </p>
                      )}

                      {/* Actions */}
                      {canAction && col === 'Pending' && (
                        <div className="flex gap-1 pt-0.5">
                          <button className="btn btn-primary flex-1" style={{ height:30, fontSize:11, padding:'0 8px' }}
                            onClick={() => advance(r, 'approve')}>Approve</button>
                          <button className="btn btn-danger flex-1" style={{ height:30, fontSize:11, padding:'0 8px' }}
                            onClick={() => setActionModal({ req: r, action: 'reject' })}>Reject</button>
                        </div>
                      )}
                      {canAction && col === 'Approved' && (
                        <TechnicianAssign onAssign={name => advance(r, 'assign-technician', { technician_name: name })} />
                      )}
                      {canAction && col === 'Technician Assigned' && (
                        <button className="btn btn-outline w-full" style={{ height:30, fontSize:11 }}
                          onClick={() => advance(r, 'start-progress')}>Start Progress</button>
                      )}
                      {canAction && col === 'In Progress' && (
                        <button className="btn btn-primary w-full" style={{ height:30, fontSize:11 }}
                          onClick={() => setActionModal({ req: r, action: 'resolve' })}>Mark Resolved</button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {!isEmployee && !loading && (
        <p className="text-xs text-textSecondary">Approving moves the asset to Under Maintenance; resolving returns it to Available.</p>
      )}

      {showForm && (
        <RaiseRequestModal assets={assets} onClose={() => setShowForm(false)} onCreated={() => { setShowForm(false); load(); }} />
      )}

      {actionModal?.action === 'reject' && (
        <TextInputModal title="Reject Maintenance Request" label="Reason for rejection" confirmLabel="Confirm Reject"
          onConfirm={async reason => { await advance(actionModal.req, 'reject', { reason }); setActionModal(null); }}
          onClose={() => setActionModal(null)} />
      )}
      {actionModal?.action === 'resolve' && (
        <TextInputModal title="Mark Resolved" label="Resolution notes (what was done)" confirmLabel="Mark Resolved"
          onConfirm={async notes => { await advance(actionModal.req, 'resolve', { resolution_notes: notes }); setActionModal(null); }}
          onClose={() => setActionModal(null)} />
      )}
    </div>
  );
}

function TechnicianAssign({ onAssign }) {
  const [name, setName] = useState('');
  return (
    <div className="flex gap-1 pt-0.5">
      <input className="input flex-1" style={{ height:30, fontSize:11, padding:'0 8px' }}
        placeholder="Technician name" value={name} onChange={e => setName(e.target.value)} />
      <button className="btn btn-outline shrink-0" style={{ height:30, fontSize:11, padding:'0 8px' }}
        onClick={() => name && onAssign(name)}>Assign</button>
    </div>
  );
}

function RaiseRequestModal({ assets, onClose, onCreated }) {
  const [form, setForm] = useState({ asset_id: '', issue_description: '', priority: 'Medium' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault(); setError(''); setBusy(true);
    try { await api.post('/maintenance', form); onCreated(); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return (
    <Modal title="Raise Maintenance Request" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="label">Asset</label>
          <select className="input mt-1" required value={form.asset_id} onChange={e => setForm({ ...form, asset_id: e.target.value })}>
            <option value="">— select asset —</option>
            {assets.map(a => <option key={a.id} value={a.id}>{a.asset_tag} — {a.name}</option>)}
          </select>
          {assets.length === 0 && <p className="text-xs text-textSecondary mt-1">No assets available.</p>}
        </div>
        <div>
          <label className="label">Describe the issue</label>
          <textarea className="input mt-1" rows={3} required value={form.issue_description}
            onChange={e => setForm({ ...form, issue_description: e.target.value })} />
        </div>
        <div>
          <label className="label">Priority</label>
          <select className="input mt-1" value={form.priority} onChange={e => setForm({ ...form, priority: e.target.value })}>
            {['Low', 'Medium', 'High', 'Critical'].map(p => <option key={p}>{p}</option>)}
          </select>
        </div>
        {error && <div className="text-sm text-danger bg-red-50 border border-red-200 rounded-xl px-3 py-2">{error}</div>}
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? 'Submitting…' : 'Submit Request'}</button>
      </form>
    </Modal>
  );
}
