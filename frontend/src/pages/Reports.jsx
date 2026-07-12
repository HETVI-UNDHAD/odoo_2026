import { useEffect, useState } from 'react';
import { api } from '../api/client';

export default function Reports() {
  const [deptSummary, setDeptSummary] = useState({});
  const [maintFreq, setMaintFreq] = useState({});
  const [usage, setUsage] = useState({ most_used: [] });
  const [retirement, setRetirement] = useState([]);

  useEffect(() => {
    api.get('/dashboard/reports/department-allocation-summary').then((d) => setDeptSummary(d.department_allocation_summary));
    api.get('/dashboard/reports/maintenance-frequency').then((d) => setMaintFreq(d.maintenance_frequency_by_asset));
    api.get('/dashboard/reports/idle-vs-most-used').then(setUsage);
    api.get('/dashboard/reports/due-for-maintenance-or-retirement').then((d) => setRetirement(d.nearing_retirement));
  }, []);

  function exportCSV() {
    const rows = [['Department', 'Active Allocations'], ...Object.entries(deptSummary)];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'department-allocation-summary.csv'; a.click();
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Reports &amp; Analytics</h1>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="card">
          <h3 className="font-medium mb-2">Department-wise Allocation Summary</h3>
          <ul className="text-sm space-y-1">
            {Object.entries(deptSummary).map(([dept, count]) => (
              <li key={dept} className="flex justify-between border-b border-border/60 py-1">
                <span>{dept}</span><span className="text-accent">{count}</span>
              </li>
            ))}
            {Object.keys(deptSummary).length === 0 && <li className="text-slate-400">No data yet.</li>}
          </ul>
        </div>

        <div className="card">
          <h3 className="font-medium mb-2">Maintenance Frequency by Asset</h3>
          <ul className="text-sm space-y-1">
            {Object.entries(maintFreq).map(([tag, count]) => (
              <li key={tag} className="flex justify-between border-b border-border/60 py-1">
                <span>{tag}</span><span className="text-orange-500">{count}</span>
              </li>
            ))}
            {Object.keys(maintFreq).length === 0 && <li className="text-slate-400">No data yet.</li>}
          </ul>
        </div>

        <div className="card">
          <h3 className="font-medium mb-2">Most-Used Assets (bookings)</h3>
          <ul className="text-sm space-y-1">
            {usage.most_used.map(([tag, count]) => (
              <li key={tag} className="flex justify-between border-b border-border/60 py-1">
                <span>{tag}</span><span>{count} bookings</span>
              </li>
            ))}
            {usage.most_used.length === 0 && <li className="text-slate-400">No bookings yet.</li>}
          </ul>
        </div>

        <div className="card">
          <h3 className="font-medium mb-2">Nearing Retirement (5+ yrs)</h3>
          <ul className="text-sm space-y-1">
            {retirement.map((a) => (
              <li key={a.id} className="flex justify-between border-b border-border/60 py-1">
                <span>{a.asset_tag} — {a.name}</span><span className="text-slate-500">{a.acquisition_date}</span>
              </li>
            ))}
            {retirement.length === 0 && <li className="text-slate-400">None flagged.</li>}
          </ul>
        </div>
      </div>

      <button className="btn-outline" onClick={exportCSV}>Export Department Summary (CSV)</button>
    </div>
  );
}
