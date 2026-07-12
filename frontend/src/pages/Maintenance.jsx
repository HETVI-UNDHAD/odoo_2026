import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Modal } from './Assets';

const COLUMNS = ['Pending', 'Approved', 'Technician Assigned', 'In Progress', 'Resolved'];

const COL_META = {
  Pending:               { dot: 'bg-yellow-400', bg: 'bg-yellow-50',  border: 'border-yellow-200', badge: 'badge-yellow' },
  Approved:              { dot: 'bg-blue-400',   bg: 'bg-blue-50',    border: 'border-blue-200',   badge: 'badge-blue'   },
  'Technician Assigned': { dot: 'bg-purple-400', bg: 'bg-purple-50',  border: 'border-purple-200', badge: 'badge-purple' },
  'In Progress':         { dot: 'bg-orange-400', bg: 'bg-orange-50',  border: 'border-orange-200', badge: 'badge-yellow' },
  Resolved:              { dot: 'bg-green-400',  bg: 'bg-green-50',   border: 'border-green-200',  badge: 'badge-green'  },
};

const PRIORITY_BADGE = { Low: 'badge-gray', Medium: 'badge-blue', High: 'badge-yellow', Critical: 'badge-red' };

export default function Maintenance() {
  const { employee } = useAuth();
  const [requests, setRequests] = useState([]);
  const [assets,   setAssets]   = useState([]);
  const [showForm, setShowForm] = useState(false);
  const canManage = ['Admin', 'Asset Manager'].includes(employee?.role);

  async function load() {
    const d = await api.get('/maintenance');
    setRequests(d.requests || []);
  }
  useEffect(() => {
    load();
    api.get('/assets').then(d => setAssets(d.assets || []));
  }, []);

  async function advance(req, action, payload = {}) {
    await api.patch(`/maintenance/${req.id}/${action}`, payload);
    load();
  }

  const total    = requests.length;
  const resolved = requests.filter(r => r.status === 'Resolved').length;
  const critical = requests.filter(r => r.priority === 'Critical' && r.status !== 'Resolved').length;

  return (
    <div className="space-y-6 animate-fadeUp">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-textPrimary">Maintenance</h1>
          <p className="text-sm text-textSecondary mt-0.5">Track and manage asset maintenance requests</p>
        </div>
        <button
  onClick={() => setShowForm(true)}
  className="
    inline-flex
    items-center
    gap-2
    h-11
    px-5
    rounded-xl
    bg-emerald-600
    text-white
    font-semibold
    shadow-lg
    shadow-emerald-200/50
    hover:bg-emerald-700
    hover:-translate-y-0.5
    transition-all
    duration-200
  "
>
        
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <path d="M12 5v14M5 12h14"/>
          </svg>
          Raise Request
        </button>
      </div>

      {/* Stats strip */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Total Requests', value: total,    color: 'text-textPrimary' },
          { label: 'Resolved',       value: resolved, color: 'text-primary'     },
          { label: 'Critical Open',  value: critical, color: 'text-danger'      },
        ].map(s => (
          <div key={s.label} className="card py-4 text-center">
            <div className={`text-2xl font-bold ${s.color}`}>{s.value}</div>
            <div className="text-xs text-textSecondary mt-0.5">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Kanban board */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        {COLUMNS.map(col => {
          const cards = requests.filter(r => r.status === col);
          const meta  = COL_META[col];
          return (
            <div key={col} className="flex flex-col gap-3">
              {/* Column header */}
              <div className={`flex items-center gap-2 px-3 py-2 rounded-[10px] border ${meta.bg} ${meta.border}`}>
                <span className={`w-2 h-2 rounded-full shrink-0 ${meta.dot}`} />
                <span className="text-xs font-semibold text-textPrimary flex-1 truncate">{col}</span>
                <span className="text-xs font-bold text-textSecondary bg-white/70 rounded-full px-1.5 py-0.5 min-w-[20px] text-center">
                  {cards.length}
                </span>
              </div>

              {/* Cards */}
              <div className="space-y-2">
                {cards.length === 0 && (
                  <div className="text-xs text-textSecondary text-center py-6 border-2 border-dashed border-border rounded-[12px]">
                    No items
                  </div>
                )}
                {cards.map(r => (
                  <div key={r.id} className="card p-3 space-y-2.5 hover:shadow-cardHover transition-shadow duration-200">
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono text-xs font-bold text-textPrimary">{r.asset?.asset_tag}</span>
                      <span className={PRIORITY_BADGE[r.priority] ?? 'badge-gray'}>{r.priority}</span>
                    </div>
                    <p className="text-xs text-textSecondary line-clamp-2 leading-relaxed">{r.issue_description}</p>
                    {r.technician_name && (
                      <p className="text-xs text-textSecondary">
                        <span className="font-medium">Tech:</span> {r.technician_name}
                      </p>
                    )}

                    {/* Actions */}
                    {canManage && col === 'Pending' && (
                      <div className="flex gap-1 pt-0.5">
                        <button className="btn-primary flex-1" style={{ height: 28, fontSize: 11, padding: '0 8px' }}
                          onClick={() => advance(r, 'approve')}>Approve</button>
                        <button className="btn-danger flex-1" style={{ height: 28, fontSize: 11, padding: '0 8px' }}
                          onClick={() => advance(r, 'reject', { reason: 'Not eligible' })}>Reject</button>
                      </div>
                    )}
                    {canManage && col === 'Approved' && (
                      <TechnicianAssign onAssign={name => advance(r, 'assign-technician', { technician_name: name })} />
                    )}
                    {canManage && col === 'Technician Assigned' && (
                      <button className="btn-outline w-full" style={{ height: 28, fontSize: 11 }}
                        onClick={() => advance(r, 'start-progress')}>Start Progress</button>
                    )}
                    {canManage && col === 'In Progress' && (
                      <button className="btn-primary w-full" style={{ height: 28, fontSize: 11 }}
                        onClick={() => advance(r, 'resolve', { resolution_notes: 'Repaired' })}>Mark Resolved</button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {showForm && (
        <RaiseRequestModal assets={assets}
          onClose={() => setShowForm(false)}
          onCreated={() => { setShowForm(false); load(); }} />
      )}
    </div>
  );
}

function TechnicianAssign({ onAssign }) {
  const [name, setName] = useState('');
  return (
    <div className="flex gap-1 pt-0.5">
      <input className="input flex-1" style={{ height: 28, fontSize: 11, padding: '0 8px' }}
        placeholder="Technician name" value={name} onChange={e => setName(e.target.value)} />
      <button className="btn-outline shrink-0" style={{ height: 28, fontSize: 11, padding: '0 8px' }}
        onClick={() => name && onAssign(name)}>Assign</button>
    </div>
  );
}

function RaiseRequestModal({ assets, onClose, onCreated }) {
  const [form, setForm] = useState({ asset_id: '', issue_description: '', priority: 'Medium' });
  const [loading, setLoading] = useState(false);

  async function submit(e) {
    e.preventDefault(); setLoading(true);
    try { await api.post('/maintenance', form); onCreated(); }
    finally { setLoading(false); }
  }

  return (
    <Modal title="Raise Maintenance Request" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="label">Asset</label>
          <select className="input mt-1" required value={form.asset_id}
            onChange={e => setForm({ ...form, asset_id: e.target.value })}>
            <option value="">— select asset —</option>
            {assets.map(a => <option key={a.id} value={a.id}>{a.asset_tag} — {a.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Describe the issue</label>
          <textarea className="input mt-1" rows={3} required value={form.issue_description}
            onChange={e => setForm({ ...form, issue_description: e.target.value })} />
        </div>
        <div>
          <label className="label">Priority</label>
          <select className="input mt-1" value={form.priority}
            onChange={e => setForm({ ...form, priority: e.target.value })}>
            {['Low', 'Medium', 'High', 'Critical'].map(p => <option key={p}>{p}</option>)}
          </select>
        </div>
        <button className="btn-primary w-full" disabled={loading}>
          {loading ? 'Submitting…' : 'Submit Request'}
        </button>
      </form>
    </Modal>
  );
}
