import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

const STATUS_BADGE = {
  'Upcoming':         'badge-green',
  'Pending Approval': 'badge-yellow',
  'Ongoing':          'badge-blue',
  'Completed':        'badge-gray',
  'Cancelled':        'badge-gray',
  'Rejected':         'badge-red',
};

function RejectModal({ booking, onConfirm, onClose }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true);
    await onConfirm(booking.id, reason);
    setBusy(false);
  }
  return (
    <div className="fixed inset-0 bg-green-950/30 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fadeIn" onClick={onClose}>
      <div className="card w-full max-w-sm animate-fadeUp" onClick={e => e.stopPropagation()}>
        <div className="flex justify-between items-center mb-4">
          <h3 className="section-title">Reject Booking</h3>
          <button className="btn-icon" onClick={onClose}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
          </button>
        </div>
        <p className="text-sm text-textSecondary mb-4">
          <span className="font-semibold text-textPrimary">{booking.asset?.asset_tag} — {booking.asset?.name}</span>
          {' '}booked by <span className="font-semibold text-textPrimary">{booking.booked_by_employee?.name}</span>
        </p>
        <div className="mb-4">
          <label className="label">Reason for rejection (optional)</label>
          <textarea className="input mt-1" rows={3} value={reason} onChange={e => setReason(e.target.value)} />
        </div>
        <div className="flex gap-2">
          <button className="btn btn-danger flex-1" disabled={busy} onClick={go}>{busy ? 'Rejecting…' : 'Confirm Reject'}</button>
          <button className="btn btn-secondary flex-1" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  );
}

export default function Booking() {
  const { employee } = useAuth();
  const role      = employee?.role;
  const isManager = ['Admin', 'Asset Manager'].includes(role);

  const [resources, setResources]             = useState([]);
  const [resourceId, setResourceId]           = useState('');
  const [bookings, setBookings]               = useState([]);
  const [myBookings, setMyBookings]           = useState([]);
  const [pendingBookings, setPendingBookings] = useState([]);
  const [loading, setLoading]                 = useState(false);
  const [start, setStart]                     = useState('');
  const [end, setEnd]                         = useState('');
  const [purpose, setPurpose]                 = useState('');
  const [error, setError]                     = useState('');
  const [success, setSuccess]                 = useState('');
  const [rejectModal, setRejectModal]         = useState(null);
  const [busy, setBusy]                       = useState(false);

  useEffect(() => {
    if (!employee?.id) return;
    api.get('/assets/bookable').then(d => setResources(d.assets || [])).catch(() => setResources([]));
    loadMyBookings();
    if (isManager) loadPending();
  }, [employee?.id, role]);

  async function loadMyBookings() {
    const d = await api.get('/bookings/mine').catch(() => ({ bookings: [] }));
    setMyBookings(d.bookings || []);
  }
  async function loadPending() {
    const d = await api.get('/bookings/pending').catch(() => ({ bookings: [] }));
    setPendingBookings(d.bookings || []);
  }
  async function loadResourceBookings(id) {
    setLoading(true);
    const d = await api.get(`/bookings?asset_id=${id}`).catch(() => ({ bookings: [] }));
    setBookings(d.bookings || []);
    setLoading(false);
  }

  useEffect(() => {
    if (resourceId) loadResourceBookings(resourceId);
    else setBookings([]);
  }, [resourceId]);

  async function book(e) {
    e.preventDefault();
    setError(''); setSuccess(''); setBusy(true);
    try {
      await api.post('/bookings', { asset_id: resourceId, start_time: start, end_time: end, purpose });
      setStart(''); setEnd(''); setPurpose('');
      setSuccess(isManager ? 'Slot booked successfully.' : 'Request submitted — awaiting approval.');
      setTimeout(() => setSuccess(''), 4000);
      loadResourceBookings(resourceId);
      loadMyBookings();
      if (isManager) loadPending();
    } catch (err) {
      setError(err.payload?.message || err.message);
    } finally { setBusy(false); }
  }

  async function cancel(id) {
    setBusy(true);
    try {
      await api.patch(`/bookings/${id}/cancel`);
      loadMyBookings();
      if (resourceId) loadResourceBookings(resourceId);
      if (isManager) loadPending();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function approve(id) {
    setBusy(true);
    try {
      await api.patch(`/bookings/${id}/approve`);
      loadPending();
      if (resourceId) loadResourceBookings(resourceId);
      loadMyBookings();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function rejectConfirm(id, reason) {
    try {
      await api.patch(`/bookings/${id}/reject`, { reason });
      setRejectModal(null);
      loadPending();
      if (resourceId) loadResourceBookings(resourceId);
      loadMyBookings();
    } catch (err) { setError(err.message); }
  }

  return (
    <div className="space-y-6 animate-fadeUp">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-textPrimary">Resource Booking</h1>
          <p className="text-sm text-textSecondary mt-0.5">Reserve shared assets and manage booking approvals</p>
        </div>
      </div>

      {error   && <div className="flex items-center gap-2 text-sm text-danger bg-red-50 border border-red-200 rounded-xl px-4 py-3">{error}</div>}
      {success && <div className="flex items-center gap-2 text-sm text-primary bg-green-50 border border-green-200 rounded-xl px-4 py-3">{success}</div>}

      {isManager && (
        <div className="card">
          <h3 className="section-title mb-4">Pending Booking Approvals</h3>
          {pendingBookings.length === 0
            ? <p className="text-sm text-textSecondary">No pending booking approvals.</p>
            : <div className="space-y-3">
                {pendingBookings.map(b => (
                  <div key={b.id} className="flex justify-between items-start text-sm border-b border-border pb-3 last:border-0">
                    <div>
                      <div className="font-semibold text-textPrimary">{b.asset?.asset_tag} — {b.asset?.name}</div>
                      <div className="text-textSecondary text-xs mt-0.5">
                        {new Date(b.start_time).toLocaleString()} → {new Date(b.end_time).toLocaleTimeString()}
                      </div>
                      <div className="text-textSecondary text-xs mt-0.5">
                        by <span className="font-medium">{b.booked_by_employee?.name}</span>
                        {b.purpose ? ` · ${b.purpose}` : ''}
                      </div>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <button className="btn btn-primary" style={{ height: 32, fontSize: 12, padding: '0 12px' }} disabled={busy} onClick={() => approve(b.id)}>Approve</button>
                      <button className="btn btn-danger"  style={{ height: 32, fontSize: 12, padding: '0 12px' }} onClick={() => setRejectModal(b)}>Reject</button>
                    </div>
                  </div>
                ))}
              </div>
          }
        </div>
      )}

      <div className="card">
        <h3 className="section-title mb-4">My Bookings</h3>
        {myBookings.length === 0
          ? <p className="text-sm text-textSecondary">You have no bookings yet.</p>
          : <div className="space-y-3">
              {myBookings.map(b => {
                const canCancel = ['Upcoming', 'Pending Approval'].includes(b.status);
                return (
                  <div key={b.id} className="flex justify-between items-start text-sm border-b border-border pb-3 last:border-0">
                    <div>
                      <div className="font-semibold text-textPrimary">{b.asset?.asset_tag} — {b.asset?.name}</div>
                      <div className="text-textSecondary text-xs mt-0.5">
                        {new Date(b.start_time).toLocaleString()} → {new Date(b.end_time).toLocaleTimeString()}
                      </div>
                      {b.purpose && <div className="text-textSecondary text-xs mt-0.5">{b.purpose}</div>}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`badge ${STATUS_BADGE[b.status] || 'badge-gray'}`}>{b.status}</span>
                      {canCancel && (
                        <button className="text-xs text-danger hover:underline font-medium" disabled={busy} onClick={() => cancel(b.id)}>Cancel</button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
        }
      </div>

      <div className="card">
        <label className="label">Select Resource</label>
        <select className="input max-w-md mt-1" value={resourceId} onChange={e => { setResourceId(e.target.value); setError(''); }}>
          <option value="">— select bookable resource —</option>
          {resources.map(r => <option key={r.id} value={r.id}>{r.asset_tag} — {r.name}</option>)}
        </select>
        {resources.length === 0 && (
          <p className="text-xs text-textSecondary mt-2">No bookable resources available. An Asset Manager must mark assets as bookable first.</p>
        )}
      </div>

      {resourceId && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="card">
            <h3 className="section-title mb-4">Existing Bookings</h3>
            {loading && <p className="text-sm text-textSecondary">Loading…</p>}
            {!loading && bookings.length === 0 && <p className="text-sm text-textSecondary">No bookings yet for this resource.</p>}
            <ul className="space-y-2 text-sm">
              {bookings.map(b => (
                <li key={b.id} className="flex justify-between items-start border-b border-border pb-2 last:border-0">
                  <div>
                    <div className="font-medium text-textPrimary">
                      {new Date(b.start_time).toLocaleString()} → {new Date(b.end_time).toLocaleTimeString()}
                    </div>
                    <div className="text-xs text-textSecondary mt-0.5">
                      {b.booked_by_employee?.name}{b.booked_by === employee?.id ? ' (you)' : ''}
                    </div>
                  </div>
                  <span className={`badge ${STATUS_BADGE[b.status] || 'badge-gray'} shrink-0`}>{b.status}</span>
                </li>
              ))}
            </ul>
          </div>

          <form onSubmit={book} className="card space-y-4">
            <h3 className="section-title">Book a Slot</h3>
            {!isManager && (
              <p className="text-xs text-textSecondary">Your request will be sent to the Asset Manager for approval.</p>
            )}
            <div>
              <label className="label">Start</label>
              <input type="datetime-local" className="input mt-1" value={start} onChange={e => setStart(e.target.value)} required />
            </div>
            <div>
              <label className="label">End</label>
              <input type="datetime-local" className="input mt-1" value={end} onChange={e => setEnd(e.target.value)} required />
            </div>
            <div>
              <label className="label">Purpose</label>
              <input className="input mt-1" value={purpose} onChange={e => setPurpose(e.target.value)} />
            </div>
            <button className="btn btn-primary w-full" disabled={busy}>
              {busy ? 'Submitting…' : isManager ? 'Book Slot' : 'Request Slot'}
            </button>
          </form>
        </div>
      )}

      {rejectModal && (
        <RejectModal booking={rejectModal} onConfirm={rejectConfirm} onClose={() => setRejectModal(null)} />
      )}
    </div>
  );
}
