import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Modal } from './Assets';

const COLUMNS = ['Pending', 'Approved', 'Technician Assigned', 'In Progress', 'Resolved'];

export default function Maintenance() {
  const { employee } = useAuth();
  const [requests, setRequests] = useState([]);
  const [assets, setAssets] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const canManage = ['Admin', 'Asset Manager'].includes(employee?.role);

  async function load() {
    const d = await api.get('/maintenance');
    setRequests(d.requests);
  }
  useEffect(() => { load(); api.get('/assets').then((d) => setAssets(d.assets)); }, []);

  async function advance(req, action, payload = {}) {
    await api.patch(`/maintenance/${req.id}/${action}`, payload);
    load();
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Maintenance Management</h1>
        <button className="btn-primary" onClick={() => setShowForm(true)}>+ Raise Request</button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
        {COLUMNS.map((col) => (
          <div key={col} className="card">
            <h3 className="text-xs font-medium text-slate-500 mb-2">{col}</h3>
            <div className="space-y-2">
              {requests.filter((r) => r.status === col).map((r) => (
                <div key={r.id} className="border border-border rounded-lg p-2 text-xs space-y-1">
                  <div className="font-medium">{r.asset?.asset_tag}</div>
                  <div className="text-slate-500">{r.issue_description}</div>
                  <div className="text-slate-400">{r.priority} priority</div>
                  {canManage && col === 'Pending' && (
                    <div className="flex gap-1 pt-1">
                      <button className="btn-primary py-0.5 px-2 text-xs" onClick={() => advance(r, 'approve')}>Approve</button>
                      <button className="btn-danger py-0.5 px-2 text-xs" onClick={() => advance(r, 'reject', { reason: 'Not eligible' })}>Reject</button>
                    </div>
                  )}
                  {canManage && col === 'Approved' && (
                    <TechnicianAssign onAssign={(name) => advance(r, 'assign-technician', { technician_name: name })} />
                  )}
                  {canManage && col === 'Technician Assigned' && (
                    <button className="btn-outline py-0.5 px-2 text-xs" onClick={() => advance(r, 'start-progress')}>Start Progress</button>
                  )}
                  {canManage && col === 'In Progress' && (
                    <button className="btn-primary py-0.5 px-2 text-xs" onClick={() => advance(r, 'resolve', { resolution_notes: 'Repaired' })}>Mark Resolved</button>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <p className="text-xs text-slate-500">Approving a card moves the asset to Under Maintenance; resolving returns it to Available.</p>

      {showForm && <RaiseRequestModal assets={assets} onClose={() => setShowForm(false)} onCreated={() => { setShowForm(false); load(); }} />}
    </div>
  );
}

function TechnicianAssign({ onAssign }) {
  const [name, setName] = useState('');
  return (
    <div className="flex gap-1 pt-1">
      <input className="input py-0.5 px-1 text-xs" placeholder="Technician" value={name} onChange={(e) => setName(e.target.value)} />
      <button className="btn-outline py-0.5 px-2 text-xs" onClick={() => name && onAssign(name)}>Assign</button>
    </div>
  );
}

function RaiseRequestModal({ assets, onClose, onCreated }) {
  const [form, setForm] = useState({ asset_id: '', issue_description: '', priority: 'Medium' });
  async function submit(e) {
    e.preventDefault();
    await api.post('/maintenance', form);
    onCreated();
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
        <button className="btn-primary w-full">Submit Request</button>
      </form>
    </Modal>
  );
}
