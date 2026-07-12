import { useState } from 'react';

const AUDITORS = ['Sarah Mitchell', 'James Okafor'];

const ASSETS = [
  { id: 1, tag: 'AF-0011', name: 'Dell Latitude 5540',       location: 'Engineering — Desk 4A',    status: 'Verified' },
  { id: 2, tag: 'AF-0015', name: 'HP LaserJet Pro M404',     location: 'Engineering — Print Room', status: 'Verified' },
  { id: 3, tag: 'AF-0023', name: 'Logitech MX Keys Keyboard', location: 'Engineering — Desk 7B',   status: 'Missing'  },
  { id: 4, tag: 'AF-0031', name: 'LG 27" Monitor',           location: 'Engineering — Desk 2C',    status: 'Verified' },
  { id: 5, tag: 'AF-0038', name: 'Cisco IP Phone 8841',      location: 'Engineering — Desk 1A',    status: 'Damaged'  },
  { id: 6, tag: 'AF-0042', name: 'MacBook Pro 14"',          location: 'Engineering — Desk 9D',    status: 'Verified' },
  { id: 7, tag: 'AF-0047', name: 'Jabra Evolve2 Headset',    location: 'Engineering — Desk 3B',    status: 'Verified' },
];

const STATUS_STYLE = {
  Verified: 'bg-green-50  text-green-700  border-green-200',
  Missing:  'bg-red-50    text-red-700    border-red-200',
  Damaged:  'bg-orange-50 text-orange-700 border-orange-200',
};

export default function Audit() {
  const [items, setItems]         = useState(ASSETS);
  const [closed, setClosed]       = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  function mark(id, status) {
    if (closed) return;
    setItems((prev) => prev.map((a) => a.id === id ? { ...a, status } : a));
  }

  const flagged = items.filter((a) => ['Missing', 'Damaged'].includes(a.status));

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Audit Cycle</h1>
        {closed && (
          <span className="text-xs font-medium px-3 py-1 rounded-full bg-slate-100 text-slate-500 border border-slate-200">
            Closed
          </span>
        )}
      </div>

      {/* Audit info card */}
      <div className="card max-w-2xl border-l-4 border-accent space-y-3">
        <div className="flex items-start justify-between">
          <div>
            <div className="font-semibold text-base">Q3 Audit — Engineering Department</div>
            <div className="text-sm text-slate-500 mt-0.5">1 July 2025 – 15 July 2025</div>
          </div>
          <span className={`text-xs font-medium px-3 py-1 rounded-full border ${closed ? 'bg-slate-50 text-slate-500 border-slate-200' : 'bg-green-50 text-green-700 border-green-200'}`}>
            {closed ? 'Closed' : 'Open'}
          </span>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs text-slate-400 font-medium uppercase tracking-wide">Auditors</span>
          {AUDITORS.map((a) => (
            <span key={a} className="px-2 py-0.5 rounded-full bg-accentSoft text-accent text-xs font-medium border border-accent/20">
              {a}
            </span>
          ))}
        </div>
        <div className="text-xs text-slate-400">
          {items.filter((a) => a.status === 'Verified').length} of {items.length} assets verified · {flagged.length} flagged
        </div>
      </div>

      {/* Checklist table */}
      <div className="card max-w-4xl">
        <h3 className="font-medium text-sm mb-3">Verification Checklist</h3>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-slate-400 uppercase tracking-wide border-b border-border">
              <th className="pb-2 font-medium">Asset</th>
              <th className="pb-2 font-medium">Expected Location</th>
              <th className="pb-2 font-medium">Verification Status</th>
            </tr>
          </thead>
          <tbody>
            {items.map((a) => (
              <tr key={a.id} className="border-b border-border/60 last:border-0">
                <td className="py-2.5">
                  <div className="font-medium text-slate-800">{a.tag}</div>
                  <div className="text-xs text-slate-400">{a.name}</div>
                </td>
                <td className="py-2.5 text-slate-600">{a.location}</td>
                <td className="py-2.5">
                  {!closed ? (
                    <div className="flex gap-1 flex-wrap">
                      {['Verified', 'Missing', 'Damaged'].map((s) => (
                        <button
                          key={s}
                          onClick={() => mark(a.id, s)}
                          className={`text-xs px-2 py-0.5 rounded-full border font-medium transition-all ${
                            a.status === s
                              ? STATUS_STYLE[s]
                              : 'bg-white text-slate-400 border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${STATUS_STYLE[a.status] || 'bg-slate-50 text-slate-500 border-slate-200'}`}>
                      {a.status}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Flagged banner */}
        {flagged.length > 0 && (
          <div className="mt-4 flex items-start gap-2 bg-yellow-50 border border-yellow-300 text-yellow-800 rounded-lg p-3 text-sm">
            <span className="text-lg leading-none mt-0.5">⚠</span>
            <div>
              <span className="font-semibold">{flagged.length} asset{flagged.length > 1 ? 's' : ''} flagged</span>
              {' — '}discrepancy report generated automatically.
              <div className="mt-1 text-xs text-yellow-700 space-y-0.5">
                {flagged.map((a) => (
                  <div key={a.id}>
                    • {a.tag} — {a.name}{' '}
                    <span className={`ml-1 px-1.5 py-0.5 rounded-full border text-xs font-medium ${STATUS_STYLE[a.status]}`}>
                      {a.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {!closed && (
          <div className="mt-4 flex justify-end">
            <button className="btn-outline text-sm" onClick={() => setShowConfirm(true)}>
              Close Audit Cycle
            </button>
          </div>
        )}
      </div>

      {/* Confirm close modal */}
      {showConfirm && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" onClick={() => setShowConfirm(false)}>
          <div className="card w-full max-w-sm space-y-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-semibold">Close Audit Cycle?</h3>
            <p className="text-sm text-slate-500">
              This will lock all verification statuses.
              {flagged.length > 0 && ` ${flagged.length} flagged asset(s) will be recorded in the discrepancy report.`}
              {' '}This action cannot be undone.
            </p>
            <div className="flex gap-2">
              <button className="btn-primary flex-1" onClick={() => { setClosed(true); setShowConfirm(false); }}>
                Confirm Close
              </button>
              <button className="btn-outline flex-1" onClick={() => setShowConfirm(false)}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
