import { useEffect, useState } from 'react';
import { api } from '../api/client';

const STATUS_BADGE = { Upcoming: 'badge-blue', Ongoing: 'badge-green', Completed: 'badge-gray', Cancelled: 'badge-red' };

function fmt(dt) { return new Date(dt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }); }

export default function Booking() {
  const [resources,  setResources]  = useState([]);
  const [resourceId, setResourceId] = useState('');
  const [bookings,   setBookings]   = useState([]);
  const [start,      setStart]      = useState('');
  const [end,        setEnd]        = useState('');
  const [purpose,    setPurpose]    = useState('');
  const [error,      setError]      = useState('');
  const [loading,    setLoading]    = useState(false);

  useEffect(() => {
    api.get('/assets?status=Available').then(d =>
      setResources((d.assets || []).filter(a => a.is_bookable))
    );
  }, []);

  async function loadBookings(id) {
    const d = await api.get(`/bookings?asset_id=${id}`);
    setBookings(d.bookings || []);
  }
  useEffect(() => { if (resourceId) loadBookings(resourceId); }, [resourceId]);

  async function book(e) {
    e.preventDefault(); setError(''); setLoading(true);
    try {
      await api.post('/bookings', { asset_id: resourceId, start_time: start, end_time: end, purpose });
      setStart(''); setEnd(''); setPurpose('');
      loadBookings(resourceId);
    } catch (err) { setError(err.payload?.message || err.message); }
    finally { setLoading(false); }
  }

  async function cancel(id) {
    await api.patch(`/bookings/${id}/cancel`);
    loadBookings(resourceId);
  }

  const selected = resources.find(r => r.id === resourceId);

  return (
    <div className="space-y-6 animate-fadeUp">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-textPrimary">Resource Booking</h1>
          <p className="text-sm text-textSecondary mt-0.5">Reserve shared resources and meeting rooms</p>
        </div>
        {resourceId && (
          <div className="flex items-center gap-2 bg-green-50 border border-green-200 rounded-[12px] px-4 py-2">
            <span className="w-2 h-2 rounded-full bg-primary" />
            <span className="text-sm font-semibold text-primary">{selected?.name}</span>
            <span className="text-xs text-textSecondary font-mono">{selected?.asset_tag}</span>
          </div>
        )}
      </div>

      {/* Resource selector */}
      <div className="card max-w-lg">
        <label className="label">Select Bookable Resource</label>
        <select className="input mt-1" value={resourceId} onChange={e => setResourceId(e.target.value)}>
          <option value="">— choose a resource —</option>
          {resources.map(r => (
            <option key={r.id} value={r.id}>{r.asset_tag} — {r.name}</option>
          ))}
        </select>
        {resources.length === 0 && (
          <p className="text-xs text-textSecondary mt-2">No bookable assets available right now.</p>
        )}
      </div>

      {resourceId && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          {/* Existing bookings */}
          <div className="lg:col-span-3 card p-0 overflow-hidden">
            <div className="px-6 py-4 border-b border-border flex items-center justify-between">
              <h3 className="section-title">Existing Bookings</h3>
              <span className="text-xs text-textSecondary">{bookings.length} total</span>
            </div>
            <ul className="divide-y divide-border">
              {bookings.length === 0 && (
                <li className="px-6 py-10 text-center">
                  <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-2">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" className="text-textSecondary">
                      <rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
                    </svg>
                  </div>
                  <p className="text-sm text-textSecondary">No bookings yet for this resource.</p>
                </li>
              )}
              {bookings.map(b => (
                <li key={b.id} className="px-6 py-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-2 h-2 rounded-full shrink-0 ${
                      b.status === 'Upcoming' ? 'bg-blue-400' :
                      b.status === 'Ongoing'  ? 'bg-green-400' : 'bg-gray-300'
                    }`} />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-textPrimary truncate">
                        {fmt(b.start_time)} → {fmt(b.end_time)}
                      </p>
                      <p className="text-xs text-textSecondary mt-0.5">
                        {b.booked_by_employee?.name}
                        {b.purpose && <span className="ml-1">· {b.purpose}</span>}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={STATUS_BADGE[b.status] ?? 'badge-gray'}>{b.status}</span>
                    {b.status === 'Upcoming' && (
                      <button className="text-xs text-danger font-semibold hover:underline"
                        onClick={() => cancel(b.id)}>Cancel</button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {/* Book a slot */}
          <form onSubmit={book} className="lg:col-span-2 card space-y-4">
            <div>
              <h3 className="section-title">Book a Slot</h3>
              <p className="text-xs text-textSecondary mt-0.5">Overlapping bookings are automatically rejected.</p>
            </div>
            <div>
              <label className="label">Start</label>
              <input type="datetime-local" className="input mt-1" value={start}
                onChange={e => setStart(e.target.value)} required />
            </div>
            <div>
              <label className="label">End</label>
              <input type="datetime-local" className="input mt-1" value={end}
                onChange={e => setEnd(e.target.value)} required />
            </div>
            <div>
              <label className="label">Purpose <span className="text-textSecondary font-normal">(optional)</span></label>
              <input className="input mt-1" placeholder="e.g. Team standup" value={purpose}
                onChange={e => setPurpose(e.target.value)} />
            </div>
            {error && (
              <div className="flex items-start gap-2 text-sm text-danger bg-red-50 border border-red-200 rounded-[10px] px-3 py-2.5">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="shrink-0 mt-0.5">
                  <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                </svg>
                <span>Slot overlaps with an existing booking. {error}</span>
              </div>
            )}
            <button className="btn-primary w-full" disabled={loading}>
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <svg className="animate-spin" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" opacity=".25"/><path d="M21 12a9 9 0 00-9-9"/></svg>
                  Booking…
                </span>
              ) : 'Book Slot'}
            </button>
          </form>
        </div>
      )}

      {!resourceId && (
        <div className="card flex flex-col items-center justify-center py-16 text-center">
          <div className="w-14 h-14 rounded-2xl bg-green-50 border border-green-100 flex items-center justify-center mb-4">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" className="text-primary">
              <rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
            </svg>
          </div>
          <p className="text-sm font-semibold text-textPrimary">Select a resource to view bookings</p>
          <p className="text-xs text-textSecondary mt-1">Choose a bookable asset from the dropdown above</p>
        </div>
      )}
    </div>
  );
}
