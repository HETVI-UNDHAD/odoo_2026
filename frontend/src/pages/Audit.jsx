import { useState } from 'react';

const AUDITORS = ['Sarah Mitchell', 'James Okafor'];

const ASSETS = [
  { id: 1, tag: 'AF-0011', name: 'Dell Latitude 5540',        location: 'Engineering — Desk 4A',    status: 'Verified' },
  { id: 2, tag: 'AF-0015', name: 'HP LaserJet Pro M404',      location: 'Engineering — Print Room', status: 'Verified' },
  { id: 3, tag: 'AF-0023', name: 'Logitech MX Keys Keyboard', location: 'Engineering — Desk 7B',    status: 'Missing'  },
  { id: 4, tag: 'AF-0031', name: 'LG 27" Monitor',            location: 'Engineering — Desk 2C',    status: 'Verified' },
  { id: 5, tag: 'AF-0038', name: 'Cisco IP Phone 8841',       location: 'Engineering — Desk 1A',    status: 'Damaged'  },
  { id: 6, tag: 'AF-0042', name: 'MacBook Pro 14"',           location: 'Engineering — Desk 9D',    status: 'Verified' },
  { id: 7, tag: 'AF-0047', name: 'Jabra Evolve2 Headset',     location: 'Engineering — Desk 3B',    status: 'Verified' },
];

const STATUS_BADGE = {
  Verified: 'badge-green',
  Missing:  'badge-red',
  Damaged:  'badge-orange',
};

export default function Audit() {
  const [items, setItems]           = useState(ASSETS);
  const [closed, setClosed]         = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  function mark(id, status) {
    if (closed) return;
    setItems(prev => prev.map(a => a.id === id ? { ...a, status } : a));
  }

  const flagged = items.filter(a => ['Missing', 'Damaged'].includes(a.status));

  return (
    <div className="space-y-6 animate-fadeUp">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-textPrimary">Audit Cycle</h1>
          <p className="text-sm text-textSecondary mt-0.5">Verify assets and track discrepancies</p>
        </div>
        {closed && <span className="badge badge-gray">Closed</span>}
      </div>

      {/* Audit info card */}
      <div className="card max-w-2xl" style={{ borderLeft: '4px solid #16A34A' }}>
        <div className="flex items-start justify-between mb-3">
          <div>
            <div className="font-bold text-textPrimary text-base">Q3 Audit — Engineering Department</div>
            <div className="text-sm text-textSecondary mt-0.5">1 July 2025 – 15 July 2025</div>
          </div>
          <span className={`badge ${closed ? 'badge-gray' : 'badge-green'}`}>
            {closed ? 'Closed' : 'Open'}
          </span>
        </div>
        <div className="flex items-center gap-2 flex-wrap mb-3">
          <span className="text-xs text-textSecondary font-semibold uppercase tracking-wider">Auditors</span>
          {AUDITORS.map(a => (
            <span key={a} className="badge badge-green">{a}</span>
          ))}
        </div>
        <div className="text-xs text-textSecondary">
          {items.filter(a => a.status === 'Verified').length} of {items.length} assets verified · {flagged.length} flagged
        </div>
      </div>

      {/* Checklist */}
      <div className="card max-w-4xl p-0 overflow-hidden">
        <div className="px-6 py-4 border-b border-border">
          <h3 className="section-title">Verification Checklist</h3>
        </div>
        <div className="overflow-x-auto">
          <table>
            <thead>
              <tr>
                <th>Asset</th>
                <th>Expected Location</th>
                <th>Verification Status</th>
              </tr>
            </thead>
            <tbody>
              {items.map(a => (
                <tr key={a.id}>
                  <td>
                    <div className="font-semibold text-textPrimary">{a.tag}</div>
                    <div className="text-xs text-textSecondary">{a.name}</div>
                  </td>
                  <td className="text-textSecondary">{a.location}</td>
                  <td>
                    {!closed ? (
                      <div className="flex gap-1 flex-wrap">
                        {['Verified', 'Missing', 'Damaged'].map(s => (
                          <button
                            key={s}
                            onClick={() => mark(a.id, s)}
                            className={`badge cursor-pointer transition-all ${
                              a.status === s ? STATUS_BADGE[s] : 'badge-gray hover:border-border'
                            }`}
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <span className={`badge ${STATUS_BADGE[a.status] || 'badge-gray'}`}>{a.status}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {flagged.length > 0 && (
          <div className="mx-6 mb-4 mt-2 flex items-start gap-3 bg-yellow-50 border border-yellow-200 text-yellow-800 rounded-xl p-4 text-sm">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="shrink-0 mt-0.5"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
            <div>
              <span className="font-semibold">{flagged.length} asset{flagged.length > 1 ? 's' : ''} flagged</span>
              {' — '}discrepancy report generated automatically.
              <div className="mt-1 space-y-0.5">
                {flagged.map(a => (
                  <div key={a.id} className="text-xs">
                    • {a.tag} — {a.name}{' '}
                    <span className={`badge ${STATUS_BADGE[a.status]} ml-1`}>{a.status}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {!closed && (
          <div className="px-6 pb-5 flex justify-end">
            <button className="btn btn-secondary" onClick={() => setShowConfirm(true)}>
              Close Audit Cycle
            </button>
          </div>
        )}
      </div>

      {showConfirm && (
        <div className="fixed inset-0 bg-green-950/30 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fadeIn"
          onClick={() => setShowConfirm(false)}>
          <div className="card w-full max-w-sm animate-fadeUp" onClick={e => e.stopPropagation()}>
            <h3 className="section-title mb-3">Close Audit Cycle?</h3>
            <p className="text-sm text-textSecondary mb-5">
              This will lock all verification statuses.
              {flagged.length > 0 && ` ${flagged.length} flagged asset(s) will be recorded in the discrepancy report.`}
              {' '}This action cannot be undone.
            </p>
            <div className="flex gap-2">
              <button className="btn btn-primary flex-1" onClick={() => { setClosed(true); setShowConfirm(false); }}>
                Confirm Close
              </button>
              <button className="btn btn-secondary flex-1" onClick={() => setShowConfirm(false)}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
