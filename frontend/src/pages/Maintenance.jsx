import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Modal } from './Assets';

const COLUMNS = ['Pending', 'Approved', 'Technician Assigned', 'In Progress', 'Resolved'];

export default function Maintenance() {
  const { employee } = useAuth();
  const role = employee?.role;
  const canManage = ['Admin', 'Asset Manager'].includes(role);
  const isEmployee = role === 'Employee';

  const [requests, setRequests] = useState([]);
  const [assets, setAssets] = useState([]);
  const [showForm, setShowForm] = useState(false);

  async function load() {
    const d = await api.get('/maintenance');
    // Employees only see their own requests (server scopes by raised_by)
    setRequests(d.requests || []);
  }

  useEffect(() => {
    load();
    // Employees use /assets/bookable as a proxy to get asset list for raising requests
    // Dept Head uses /assets (server scopes to their dept)
    // Admin/AM use /assets (full list)
    if (isEmployee) {
      // Employee raises requests on their allocated assets
      api.get('/allocations?status=Active').then((d) =>
        setAssets((d.allocations || []).map((a) => a.asset).filter(Boolean))
      );
    } else {
      api.get('/assets').then((d) => setAssets(d.assets || [])).catch(() => setAssets([]));
    }
  }, []);

  async function advance(req, action, payload = {}) {
    if (action === 'reject') {
      const reason = prompt('Reason for rejection:');
      if (reason === null) return;
      payload = { reason };
    }
    if (action === 'resolve') {
      const notes = prompt('Resolution notes (what was done):');
      if (notes === null) return;
      payload = { resolution_notes: notes };
    }
    try {
      await api.patch(`/maintenance/${req.id}/${action}`, payload);
      load();
    } catch (err) { alert(err.message); }
  }

  // Employees only see their own requests
  const visibleRequests = isEmployee
    ? requests.filter((r) => r.raised_by === employee?.id)
    : requests;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">
          {isEmployee ? 'My Maintenance Requests' : 'Maintenance Management'}
        </h1>
        <button className="btn-primary" onClick={() => setShowForm(true)}>+ Raise Request</button>
      </div>

      {isEmployee ? (
        // Employee: simple list view instead of kanban
        <div className="card space-y-3">
          {visibleRequests.length === 0 && (
            <p className="text-sm text-slate-500">No maintenance requests raised by you.</p>
          )}
          {visibleRequests.map((r) => (
            <div key={r.id} className="border border-border rounded-lg p-3 text-sm space-y-1">
              <div className="flex justify-between">
                <span className="font-medium">{r.asset?.asset_tag} — {r.asset?.name}</span>
                <span className={`badge ${
                  r.status === 'Resolved' ? 'border-accent text-accent' :
                  r.status === 'Pending' ? 'border-yellow-400 text-yellow-600' :
                  'border-blue-400 text-blue-600'
                }`}>{r.status}</span>
              </div>
              <div className="text-slate-500">{r.issue_description}</div>
              <div className="text-xs text-slate-400">{r.priority} priority · {new Date(r.raised_at).toLocaleDateString()}</div>
            </div>
          ))}
        </div>
      ) : (
        // Manager / Dept Head: kanban board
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
                      {r.raised_by_employee && (
                        <div className="text-slate-400">by {r.raised_by_employee.name}</div>
                      )}
                      {canManage && col === 'Pending' && (
                        <div className="flex gap-1 pt-1">
                          <button className="btn-primary py-0.5 px-2 text-xs" onClick={() => advance(r, 'approve')}>Approve</button>
                          <button className="btn-outline py-0.5 px-2 text-xs" onClick={() => advance(r, 'reject')}>Reject</button>
                        </div>
                      )}
                      {canManage && col === 'Approved' && (
                        <TechnicianAssign onAssign={(name) => advance(r, 'assign-technician', { technician_name: name })} />
                      )}
                      {canManage && col === 'Technician Assigned' && (
                        <button className="btn-outline py-0.5 px-2 text-xs" onClick={() => advance(r, 'start-progress')}>Start Progress</button>
                      )}
                      {canManage && col === 'In Progress' && (
                        <button className="btn-primary py-0.5 px-2 text-xs" onClick={() => advance(r, 'resolve')}>Mark Resolved</button>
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
          {assets.length === 0 && (
            <p className="text-xs text-slate-400 mt-1">No assets available. You can only raise requests for assets allocated to you.</p>
          )}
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
