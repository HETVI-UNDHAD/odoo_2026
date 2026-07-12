import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function Booking() {
  const { employee } = useAuth();
  const role = employee?.role;

  const [resources, setResources] = useState([]);
  const [resourceId, setResourceId] = useState('');
  const [bookings, setBookings] = useState([]);
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [purpose, setPurpose] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    // All roles can access /assets/bookable — it only returns is_bookable=true assets
    // Dept Head gets all bookable assets (booking is org-wide, not dept-scoped)
    api.get('/assets/bookable').then((d) => setResources(d.assets || [])).catch(() => setResources([]));
  }, [role]);

  async function loadBookings(id) {
    const d = await api.get(`/bookings?asset_id=${id}`);
    setBookings(d.bookings || []);
  }

  useEffect(() => { if (resourceId) loadBookings(resourceId); }, [resourceId]);

  async function book(e) {
    e.preventDefault();
    setError('');
    try {
      await api.post('/bookings', { asset_id: resourceId, start_time: start, end_time: end, purpose });
      setStart(''); setEnd(''); setPurpose('');
      loadBookings(resourceId);
    } catch (err) {
      setError(err.payload?.message || err.message);
    }
  }

  async function cancel(id) {
    try {
      await api.patch(`/bookings/${id}/cancel`);
      loadBookings(resourceId);
    } catch (err) {
      setError(err.message);
    }
  }

  const canCancelAll = ['Admin', 'Asset Manager'].includes(role);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Resource Booking</h1>

      <div>
        <label className="label">Resource</label>
        <select className="input max-w-md" value={resourceId} onChange={(e) => setResourceId(e.target.value)}>
          <option value="">— select bookable resource —</option>
          {resources.map((r) => <option key={r.id} value={r.id}>{r.asset_tag} — {r.name}</option>)}
        </select>
        {resources.length === 0 && (
          <p className="text-xs text-slate-400 mt-1">No bookable resources available. An Asset Manager must mark assets as bookable first.</p>
        )}
      </div>

      {resourceId && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="card">
            <h3 className="font-medium mb-3">Existing Bookings</h3>
            <ul className="space-y-2 text-sm">
              {bookings.length === 0 && <li className="text-slate-500">No bookings yet for this resource.</li>}
              {bookings.map((b) => {
                const isOwn = b.booked_by === employee?.id;
                const canCancel = b.status === 'Upcoming' && (canCancelAll || isOwn);
                return (
                  <li key={b.id} className="flex justify-between items-center border-b border-border/60 pb-1">
                    <div>
                      <div>{new Date(b.start_time).toLocaleString()} → {new Date(b.end_time).toLocaleTimeString()}</div>
                      <div className="text-xs text-slate-500">
                        {b.booked_by_employee?.name}{isOwn ? ' (you)' : ''} · {b.status}
                      </div>
                    </div>
                    {canCancel && (
                      <button className="text-xs text-red-500 hover:underline" onClick={() => cancel(b.id)}>Cancel</button>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>

          <form onSubmit={book} className="card space-y-3">
            <h3 className="font-medium">Book a Slot</h3>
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
            {error && (
              <div className="border border-red-200 bg-red-50 text-red-600 text-sm rounded-lg p-2">{error}</div>
            )}
            <button className="btn-primary">Book Slot</button>
          </form>
        </div>
      )}
    </div>
  );
}
