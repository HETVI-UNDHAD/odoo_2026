import { useState } from 'react';

// ── Reusable inline modal shell ──────────────────────────────────────────────
export function Modal({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 bg-green-950/30 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-sm space-y-3" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between items-center">
          <h3 className="font-semibold">{title}</h3>
          <button className="text-slate-400 hover:text-slate-600 text-lg leading-none" onClick={onClose}>✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

// ── Approve asset request (allocate to employee) ─────────────────────────────
export function ApproveRequestModal({ request, onConfirm, onClose, busy }) {
  const [expectedReturn, setExpectedReturn] = useState('');
  const [notes, setNotes] = useState('');
  return (
    <Modal title="Approve Asset Request" onClose={onClose}>
      <p className="text-sm text-slate-600">
        Allocate <span className="font-medium">{request.asset?.asset_tag} — {request.asset?.name}</span> to{' '}
        <span className="font-medium">{request.requested_by_employee?.name}</span>.
      </p>
      <div>
        <label className="label">Expected Return Date (optional)</label>
        <input type="date" className="input" value={expectedReturn} onChange={(e) => setExpectedReturn(e.target.value)} />
      </div>
      <div>
        <label className="label">Notes (optional)</label>
        <input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
      <div className="flex gap-2 pt-1">
        <button className="btn-primary flex-1" disabled={busy} onClick={() => onConfirm(expectedReturn, notes)}>
          {busy ? 'Allocating…' : 'Confirm & Allocate'}
        </button>
        <button className="btn-outline flex-1" onClick={onClose}>Cancel</button>
      </div>
    </Modal>
  );
}

// ── Reject with reason (asset request OR transfer) ───────────────────────────
export function RejectModal({ title, label, onConfirm, onClose, busy }) {
  const [reason, setReason] = useState('');
  return (
    <Modal title={title} onClose={onClose}>
      <div>
        <label className="label">{label} (optional)</label>
        <textarea className="input" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
      </div>
      <div className="flex gap-2 pt-1">
        <button className="btn-danger flex-1" disabled={busy} onClick={() => onConfirm(reason)}>
          {busy ? 'Rejecting…' : 'Confirm Reject'}
        </button>
        <button className="btn-outline flex-1" onClick={onClose}>Cancel</button>
      </div>
    </Modal>
  );
}

// ── Return check-in (condition grade + notes) ────────────────────────────────
export function ReturnCheckinModal({ allocation, onConfirm, onClose, busy }) {
  const [grade, setGrade] = useState('Good');
  const [notes, setNotes] = useState('');
  return (
    <Modal title="Approve Return — Check-in" onClose={onClose}>
      <p className="text-sm text-slate-600">
        <span className="font-medium">{allocation.asset?.asset_tag} — {allocation.asset?.name}</span>
        {' '}returned by <span className="font-medium">{allocation.employee?.name}</span>.
      </p>
      <div>
        <label className="label">Condition on return</label>
        <select className="input" value={grade} onChange={(e) => setGrade(e.target.value)}>
          {['New', 'Good', 'Fair', 'Poor', 'Damaged'].map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>
      <div>
        <label className="label">Notes (optional)</label>
        <input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
      <div className="flex gap-2 pt-1">
        <button className="btn-primary flex-1" disabled={busy} onClick={() => onConfirm(grade, notes)}>
          {busy ? 'Processing…' : 'Confirm Return'}
        </button>
        <button className="btn-outline flex-1" onClick={onClose}>Cancel</button>
      </div>
    </Modal>
  );
}
