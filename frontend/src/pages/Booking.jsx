import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

const STATUS_STYLE = {
  'Upcoming':        'text-green-600 border-green-300 bg-green-50',
  'Pending Approval':'text-yellow-600 border-yellow-300 bg-yellow-50',
  'Ongoing':         'text-blue-600 border-blue-300 bg-blue-50',
  'Completed':       'text-slate-400 border-slate-200 bg-slate-50',
  'Cancelled':       'text-slate-400 border-slate-200 bg-slate-50',
  'Rejected':        'text-red-500 border-red-200 bg-red-50',
};

function RejectModal({ booking, onConfirm, onClose }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy]     = useState(false);
  async function go() {
    setBusy(true);
    await onConfirm(booking.id, reason);
    setBusy(false);
  }
  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-sm space-y-3" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between items-center">
          <h3 className="font-semibold">Reject Booking</h3>
          <button className="text-slate-400 hover:text-slate-600" onClick={onClose}>✕</button>
        </div>
        <p className="text-sm text-slate-600">
          <span className="font-medium">{booking.asset?.asset_tag} — {booking.asset?.name}</span>
          {' '}booked by <span className="font-medium">{booking.booked_by_employee?.name}</span>
        </p>
        <div>
          <label className="label">Reason for rejection (optional)</label>
          <textarea className="input" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
        <div className="flex gap-2">
          <button className="btn-danger flex-1" disabled={busy} onClick={go}>{busy ? 'Rejecting…' : 'Confirm Reject'}</button>
          <button className="btn-outline flex-1" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  );
}

export default function Booking() {
  const { employee } = useAuth();
  const role      = employee?.role;
  const isManager = ['Admin', 'Asset Manager'].includes(role);

  const [resources, setResources]           = useState([]);
  const [resourceId, setResourceId]         = useState('');
  const [bookings, setBookings]             = useState([]);
  const [myBookings, setMyBookings]         = useState([]);
  const [pendingBookings, setPendingBookings] = useState([]);
  const [loading, setLoading]               = useState(false);
  const [start, setStart]                   = useState('');
  const [end, setEnd]                       = useState('');
  const [purpose, setPurpose]               = useState('');
  const [error, setError]                   = useState('');
  const [success, setSuccess]               = useState('');
  const [rejectModal, setRejectModal]       = useState(null);
  const [busy, setBusy]                     = useState(false);

  useEffect(() => {
    if (!employee?.id) return;
    api.get('/assets/bookable').then((d) => setResources(d.assets || [])).catch(() => setResources([]));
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
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Resource Booking</h1>

      {error   && <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</div>}
      {success && <div className="text-sm text-green-600 bg-green-50 border border-green-200 rounded-lg px-3 py-2">{success}</div>}

      {/* ── Pending approval queue (Asset Manager only) ── */}
      {isManager && (
        <div className="card space-y-2">
          <h3 className="font-medium text-sm">Pending Booking Approvals</h3>
          {pendingBookings.length === 0
            ? <p className="text-sm text-slate-400">No pending booking approvals.</p>
            : pendingBookings.map((b) => (
              <div key={b.id} className="flex justify-between items-start text-sm border-b border-border pb-2 last:border-0">
                <div>
                  <div className="font-medium">{b.asset?.asset_tag} — {b.asset?.name}</div>
                  <div className="text-slate-500 text-xs">
                    {new Date(b.start_time).toLocaleString()} → {new Date(b.end_time).toLocaleTimeString()}
                  </div>
                  <div className="text-slate-400 text-xs">
                    by <span className="font-medium">{b.booked_by_employee?.name}</span>
                    {b.purpose ? ` · ${b.purpose}` : ''}
                  </div>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button className="btn-primary text-xs" disabled={busy} onClick={() => approve(b.id)}>Approve</button>
                  <button className="btn-outline text-xs" onClick={() => setRejectModal(b)}>Reject</button>
                </div>
              </div>
            ))
          }
        </div>
      )}

      {/* ── My Bookings ── */}
      <div className="card space-y-2">
        <h3 className="font-medium text-sm">My Bookings</h3>
        {myBookings.length === 0
          ? <p className="text-sm text-slate-400">You have no bookings yet.</p>
          : myBookings.map((b) => {
            const canCancel = ['Upcoming', 'Pending Approval'].includes(b.status);
            return (
              <div key={b.id} className="flex justify-between items-start text-sm border-b border-border pb-2 last:border-0">
                <div>
                  <div className="font-medium">{b.asset?.asset_tag} — {b.asset?.name}</div>
                  <div className="text-slate-500 text-xs">
                    {new Date(b.start_time).toLocaleString()} → {new Date(b.end_time).toLocaleTimeString()}
                  </div>
                  {b.purpose && <div className="text-slate-400 text-xs">{b.purpose}</div>}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className={`text-xs border rounded-full px-2 py-0.5 ${STATUS_STYLE[b.status] || ''}`}>{b.status}</span>
                  {canCancel && (
                    <button className="text-xs text-red-500 hover:underline" disabled={busy} onClick={() => cancel(b.id)}>Cancel</button>
                  )}
                </div>
              </div>
            );
          })
        }
      </div>

      {/* ── Resource selector + book form ── */}
      <div>
        <label className="label">Resource</label>
        <select className="input max-w-md" value={resourceId} onChange={(e) => { setResourceId(e.target.value); setError(''); }}>
          <option value="">— select bookable resource —</option>
          {resources.map((r) => <option key={r.id} value={r.id}>{r.asset_tag} — {r.name}</option>)}
        </select>
        {resources.length === 0 && (
          <p className="text-xs text-slate-400 mt-1">No bookable resources available. An Asset Manager must mark assets as bookable first.</p>
        )}
      </div>

      {resourceId && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Existing bookings for selected resource */}
          <div className="card">
            <h3 className="font-medium mb-3">Existing Bookings</h3>
            {loading && <p className="text-sm text-slate-400">Loading…</p>}
            {!loading && bookings.length === 0 && <p className="text-sm text-slate-500">No bookings yet for this resource.</p>}
            <ul className="space-y-2 text-sm">
              {bookings.map((b) => (
                <li key={b.id} className="flex justify-between items-start border-b border-border/60 pb-2 last:border-0">
                  <div>
                    <div className="text-slate-700">
                      {new Date(b.start_time).toLocaleString()} → {new Date(b.end_time).toLocaleTimeString()}
                    </div>
                    <div className="text-xs text-slate-500">
                      {b.booked_by_employee?.name}{b.booked_by === employee?.id ? ' (you)' : ''}
                    </div>
                  </div>
                  <span className={`text-xs border rounded-full px-2 py-0.5 shrink-0 ${STATUS_STYLE[b.status] || ''}`}>{b.status}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Book a slot form */}
          <form onSubmit={book} className="card space-y-3">
            <h3 className="font-medium">Book a Slot</h3>
            {!isManager && (
              <p className="text-xs text-slate-500">Your request will be sent to the Asset Manager for approval.</p>
            )}
            <div>
              <label className="label">Start</label>
              <input type="datetime-local" className="input" value={start} onChange={(e) => setStart(e.target.value)} required />
            </div>
            <div>
              <label className="label">End</label>
              <input type="datetime-local" className="input" value={end} onChange={(e) => setEnd(e.target.value)} required />
            </div>
            <div>
              <label className="label">Purpose</label>
              <input className="input" value={purpose} onChange={(e) => setPurpose(e.target.value)} />
            </div>
            <button className="btn-primary" disabled={busy}>
              {busy ? 'Submitting…' : isManager ? 'Book Slot' : 'Request Slot'}
            </button>
          </form>
        </div>
      )}

      {rejectModal && (
        <RejectModal
          booking={rejectModal}
          onConfirm={rejectConfirm}
          onClose={() => setRejectModal(null)}
        />
      )}
    </div>
  );
}
