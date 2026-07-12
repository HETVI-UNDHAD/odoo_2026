import { useEffect, useState } from 'react';
import { api } from '../api/client';
import Btn, { DownloadIcon } from '../components/Btn';

export default function Reports() {
  const [deptSummary, setDeptSummary] = useState({});
  const [maintFreq,   setMaintFreq]   = useState({});
  const [usage,       setUsage]       = useState({ most_used: [] });
  const [retirement,  setRetirement]  = useState([]);

  useEffect(() => {
    api.get('/dashboard/reports/department-allocation-summary').then(d => setDeptSummary(d.department_allocation_summary || {}));
    api.get('/dashboard/reports/maintenance-frequency').then(d => setMaintFreq(d.maintenance_frequency_by_asset || {}));
    api.get('/dashboard/reports/idle-vs-most-used').then(setUsage);
    api.get('/dashboard/reports/due-for-maintenance-or-retirement').then(d => setRetirement(d.nearing_retirement || []));
  }, []);

  function exportCSV() {
    const rows = [['Department', 'Active Allocations'], ...Object.entries(deptSummary)];
    const csv  = rows.map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url; a.download = 'department-allocation-summary.csv'; a.click();
  }

  const maxDept  = Math.max(1, ...Object.values(deptSummary));
  const maxMaint = Math.max(1, ...Object.values(maintFreq));

  return (
    <div className="space-y-6 animate-fadeUp">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-textPrimary">Reports & Analytics</h1>
          <p className="text-sm text-textSecondary mt-0.5">Insights across assets, allocations, and maintenance</p>
        </div>
        <Btn variant="secondary" icon={DownloadIcon} onClick={exportCSV} ariaLabel="Export department allocation summary as CSV">
          Export CSV
        </Btn>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Dept allocation */}
        <div className="card">
          <h3 className="section-title mb-4">Department Allocation Summary</h3>
          <div className="space-y-3">
            {Object.entries(deptSummary).map(([dept, count]) => (
              <div key={dept}>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-textPrimary font-medium">{dept}</span>
                  <span className="font-bold text-primary">{count}</span>
                </div>
                <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                  <div className="h-full bg-primary rounded-full transition-all duration-500"
                    style={{ width: `${(count / maxDept) * 100}%` }} />
                </div>
              </div>
            ))}
            {Object.keys(deptSummary).length === 0 && <p className="text-sm text-textSecondary">No data yet.</p>}
          </div>
        </div>

        {/* Maintenance frequency */}
        <div className="card">
          <h3 className="section-title mb-4">Maintenance Frequency by Asset</h3>
          <div className="space-y-3">
            {Object.entries(maintFreq).map(([tag, count]) => (
              <div key={tag}>
                <div className="flex justify-between text-sm mb-1">
                  <span className="font-mono font-semibold text-textPrimary">{tag}</span>
                  <span className="font-bold text-warning">{count}</span>
                </div>
                <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                  <div className="h-full bg-warning rounded-full transition-all duration-500"
                    style={{ width: `${(count / maxMaint) * 100}%` }} />
                </div>
              </div>
            ))}
            {Object.keys(maintFreq).length === 0 && <p className="text-sm text-textSecondary">No data yet.</p>}
          </div>
        </div>

        {/* Most used */}
        <div className="card">
          <h3 className="section-title mb-4">Most-Used Assets (Bookings)</h3>
          <div className="space-y-2">
            {usage.most_used.map(([tag, count], i) => (
              <div key={tag} className="flex items-center justify-between py-2 border-b border-border last:border-0">
                <div className="flex items-center gap-3">
                  <span className="w-6 h-6 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center">
                    {i + 1}
                  </span>
                  <span className="font-mono text-sm font-semibold text-textPrimary">{tag}</span>
                </div>
                <span className="badge-blue">{count} bookings</span>
              </div>
            ))}
            {usage.most_used.length === 0 && <p className="text-sm text-textSecondary">No bookings yet.</p>}
          </div>
        </div>

        {/* Nearing retirement */}
        <div className="card">
          <h3 className="section-title mb-4">Nearing Retirement (5+ yrs)</h3>
          <div className="space-y-2">
            {retirement.map(a => (
              <div key={a.id} className="flex items-center justify-between py-2 border-b border-border last:border-0">
                <div>
                  <div className="text-sm font-semibold text-textPrimary">{a.asset_tag} — {a.name}</div>
                  <div className="text-xs text-textSecondary">Acquired {a.acquisition_date}</div>
                </div>
                <span className="badge-red">Review</span>
              </div>
            ))}
            {retirement.length === 0 && <p className="text-sm text-textSecondary">None flagged.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
