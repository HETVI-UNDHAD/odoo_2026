import { useState } from 'react';
import { api } from '../../api/client';
import { ApproveRequestModal, RejectModal, ReturnCheckinModal } from './AllocationModals';

export default function PendingQueues({ assetRequests, transferRequests, returnRequests, isAssetManager, canReturn, onRefresh }) {
  const [approveReqModal, setApproveReqModal]     = useState(null); // asset request row
  const [rejectReqModal, setRejectReqModal]       = useState(null); // asset request row
  const [rejectTransferModal, setRejectTransferModal] = useState(null); // transfer alloc row
  const [returnModal, setReturnModal]             = useState(null); // return alloc row
  const [busy, setBusy]                           = useState(false);
  const [err, setErr]                             = useState('');

  async function approveAssetRequest(reqId, expectedReturnDate, notes) {
    setBusy(true); setErr('');
    try {
      await api.patch(`/asset-requests/${reqId}/approve`, {
        expected_return_date: expectedReturnDate || undefined,
        review_notes: notes || undefined,
      });
      setApproveReqModal(null);
      onRefresh();
    } catch (e) { setErr(e.message); }
    finally { setBusy(false); }
  }

  async function rejectAssetRequest(reqId, reason) {
    setBusy(true); setErr('');
    try {
      await api.patch(`/asset-requests/${reqId}/reject`, { review_notes: reason });
      setRejectReqModal(null);
      onRefresh();
    } catch (e) { setErr(e.message); }
    finally { setBusy(false); }
  }

  async function approveTransfer(allocId) {
    setBusy(true); setErr('');
    try {
      await api.patch(`/allocations/${allocId}/transfer-approve`);
      onRefresh();
    } catch (e) { setErr(e.message); }
    finally { setBusy(false); }
  }

  async function rejectTransfer(allocId, reason) {
    setBusy(true); setErr('');
    try {
      await api.patch(`/allocations/${allocId}/transfer-reject`, { reason });
      setRejectTransferModal(null);
      onRefresh();
    } catch (e) { setErr(e.message); }
    finally { setBusy(false); }
  }

  async function approveReturn(allocId, grade, notes) {
    setBusy(true); setErr('');
    try {
      await api.patch(`/allocations/${allocId}/return`, { condition_grade: grade, condition_notes: notes });
      setReturnModal(null);
      onRefresh();
    } catch (e) { setErr(e.message); }
    finally { setBusy(false); }
  }

  return (
    <>
      {err && <div className="text-sm text-red-500 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{err}</div>}

      {/* ── Pending Asset Requests ── */}
      {isAssetManager && (
        <div className="card space-y-2">
          <h3 className="font-medium text-sm">Pending Asset Requests</h3>
          {assetRequests.length === 0
            ? <p className="text-sm text-slate-400">No pending asset requests.</p>
            : assetRequests.map((r) => (
              <div key={r.id} className="flex justify-between items-start text-sm border-b border-border pb-2 last:border-0">
                <div>
                  <div className="font-medium">
                    {r.asset ? `${r.asset.asset_tag} — ${r.asset.name}` : r.category?.name || 'Any asset'}
                  </div>
                  <div className="text-slate-500 text-xs">
                    by <span className="font-medium">{r.requested_by_employee?.name}</span> · {r.reason}
                  </div>
                  <div className="text-slate-400 text-xs">{new Date(r.created_at).toLocaleDateString()}</div>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button
                    className="btn-primary text-xs"
                    onClick={() => setApproveReqModal(r)}
                    disabled={!r.asset_id}
                    title={!r.asset_id ? 'No specific asset on this request' : ''}
                  >
                    Approve
                  </button>
                  <button className="btn-outline text-xs" onClick={() => setRejectReqModal(r)}>Reject</button>
                </div>
              </div>
            ))
          }
        </div>
      )}

      {/* ── Pending Transfer Requests ── */}
      <div className="card space-y-2">
        <h3 className="font-medium text-sm">Pending Transfer Requests</h3>
        {transferRequests.length === 0
          ? <p className="text-sm text-slate-400">No pending transfer requests.</p>
          : transferRequests.map((r) => (
            <div key={r.id} className="flex justify-between items-start text-sm border-b border-border pb-2 last:border-0">
              <div>
                <div className="font-medium">{r.asset?.asset_tag} — {r.asset?.name}</div>
                <div className="text-slate-500 text-xs">
                  held by <span className="font-medium">{r.employee?.name || '—'}</span>
                  {r.transfer_reason && <span className="text-slate-400"> · "{r.transfer_reason}"</span>}
                </div>
              </div>
              <div className="flex gap-2 shrink-0">
                <button className="btn-primary text-xs" disabled={busy} onClick={() => approveTransfer(r.id)}>Approve</button>
                <button className="btn-outline text-xs" onClick={() => setRejectTransferModal(r)}>Reject</button>
              </div>
            </div>
          ))
        }
      </div>

      {/* ── Pending Return Requests ── */}
      {canReturn && (
        <div className="card space-y-2">
          <h3 className="font-medium text-sm">Pending Return Requests</h3>
          {returnRequests.length === 0
            ? <p className="text-sm text-slate-400">No pending return requests.</p>
            : returnRequests.map((r) => (
              <div key={r.id} className="flex justify-between items-center text-sm border-b border-border pb-2 last:border-0">
                <div>
                  <div className="font-medium">{r.asset?.asset_tag} — {r.asset?.name}</div>
                  <div className="text-slate-500 text-xs">requested by <span className="font-medium">{r.employee?.name}</span></div>
                </div>
                <button className="btn-primary text-xs" onClick={() => setReturnModal(r)}>Approve Return</button>
              </div>
            ))
          }
        </div>
      )}

      {/* ── Modals ── */}
      {approveReqModal && (
        <ApproveRequestModal
          request={approveReqModal}
          busy={busy}
          onConfirm={(date, notes) => approveAssetRequest(approveReqModal.id, date, notes)}
          onClose={() => setApproveReqModal(null)}
        />
      )}
      {rejectReqModal && (
        <RejectModal
          title="Reject Asset Request"
          label="Reason for rejection"
          busy={busy}
          onConfirm={(reason) => rejectAssetRequest(rejectReqModal.id, reason)}
          onClose={() => setRejectReqModal(null)}
        />
      )}
      {rejectTransferModal && (
        <RejectModal
          title="Reject Transfer Request"
          label="Reason for rejection"
          busy={busy}
          onConfirm={(reason) => rejectTransfer(rejectTransferModal.id, reason)}
          onClose={() => setRejectTransferModal(null)}
        />
      )}
      {returnModal && (
        <ReturnCheckinModal
          allocation={returnModal}
          busy={busy}
          onConfirm={(grade, notes) => approveReturn(returnModal.id, grade, notes)}
          onClose={() => setReturnModal(null)}
        />
      )}
    </>
  );
}
