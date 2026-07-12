import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
} from 'recharts';

const COLORS = ['#16a34a', '#3b82f6', '#f59e0b', '#8b5cf6', '#ef4444', '#06b6d4', '#ec4899'];

function StatCard({ label, value, sub, color = 'text-slate-800' }) {
  return (
    <div className="bg-white border border-border rounded-xl p-4 shadow-sm space-y-1">
      <div className="text-xs text-slate-400 font-medium uppercase tracking-wide">{label}</div>
      <div className={`text-3xl font-bold ${color}`}>{value ?? '—'}</div>
      {sub && <div className="text-xs text-slate-400">{sub}</div>}
    </div>
  );
}

function SectionHeader({ title, sub }) {
  return (
    <div className="mb-4">
      <h2 className="text-base font-semibold text-slate-800">{title}</h2>
      {sub && <p className="text-xs text-slate-400 mt-0.5">{sub}</p>}
    </div>
  );
}

function EmptyState({ text }) {
  return <div className="text-sm text-slate-400 py-6 text-center">{text}</div>;
}

export default function Reports() {
  const { employee } = useAuth();
  const [deptSummary,  setDeptSummary]  = useState({});
  const [maintFreq,    setMaintFreq]    = useState({});
  const [usage,        setUsage]        = useState({ most_used: [] });
  const [retirement,   setRetirement]   = useState([]);
  const [loading,      setLoading]      = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/dashboard/reports/department-allocation-summary').then((d) => setDeptSummary(d.department_allocation_summary || {})),
      api.get('/dashboard/reports/maintenance-frequency').then((d) => setMaintFreq(d.maintenance_frequency_by_asset || {})),
      api.get('/dashboard/reports/idle-vs-most-used').then((d) => setUsage(d || { most_used: [] })),
      api.get('/dashboard/reports/due-for-maintenance-or-retirement').then((d) => setRetirement(d.nearing_retirement || [])),
    ]).finally(() => setLoading(false));
  }, []);

  // derived chart data
  const deptChartData = Object.entries(deptSummary).map(([name, value]) => ({ name, value }));
  const maintChartData = Object.entries(maintFreq)
    .sort((a, b) => b[1] - a[1]).slice(0, 8)
    .map(([name, value]) => ({ name, value }));
  const usageChartData = (usage.most_used || []).map(([name, value]) => ({ name, value }));

  const totalAllocated  = deptChartData.reduce((s, d) => s + d.value, 0);
  const totalMaint      = maintChartData.reduce((s, d) => s + d.value, 0);
  const topAsset        = maintChartData[0]?.name || '—';
  const mostBooked      = usageChartData[0]?.name || '—';

  function exportCSV(filename, headers, rows) {
    const csv = [headers, ...rows].map((r) => r.join(',')).join('\n');
    const a = Object.assign(document.createElement('a'), {
      href: URL.createObjectURL(new Blob([csv], { type: 'text/csv' })),
      download: filename,
    });
    a.click();
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-400 text-sm">
        Loading reports…
      </div>
    );
  }

  return (
    <div className="space-y-8">

      {/* ── Header ── */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Reports &amp; Analytics</h1>
          <p className="text-xs text-slate-400 mt-0.5">Live data across all asset operations</p>
        </div>
        <div className="flex gap-2">
          <button
            className="btn-outline text-xs"
            onClick={() => exportCSV(
              'dept-allocation.csv',
              ['Department', 'Active Allocations'],
              Object.entries(deptSummary)
            )}
          >
            ↓ Dept CSV
          </button>
          <button
            className="btn-outline text-xs"
            onClick={() => exportCSV(
              'maintenance-frequency.csv',
              ['Asset Tag', 'Maintenance Count'],
              Object.entries(maintFreq)
            )}
          >
            ↓ Maintenance CSV
          </button>
        </div>
      </div>

      {/* ── Summary stat cards ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Departments with Assets" value={deptChartData.length} sub="Active allocations" color="text-green-600" />
        <StatCard label="Total Active Allocations" value={totalAllocated} sub="Across all departments" color="text-blue-600" />
        <StatCard label="Total Maintenance Events" value={totalMaint} sub="All time" color="text-amber-600" />
        <StatCard label="Assets Nearing Retirement" value={retirement.length} sub="5+ years old" color={retirement.length > 0 ? 'text-red-600' : 'text-slate-800'} />
      </div>

      {/* ── Dept allocation + Maintenance frequency ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Dept allocation bar chart */}
        <div className="bg-white border border-border rounded-xl p-5 shadow-sm">
          <SectionHeader title="Department-wise Allocation" sub="Active allocations per department" />
          {deptChartData.length === 0 ? <EmptyState text="No allocation data yet." /> : (
            <>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={deptChartData} margin={{ top: 0, right: 10, left: -20, bottom: 40 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#94a3b8' }} angle={-30} textAnchor="end" interval={0} />
                  <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip contentStyle={{ borderRadius: 8, border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,.1)', fontSize: 12 }} />
                  <Bar dataKey="value" name="Allocations" radius={[4, 4, 0, 0]}>
                    {deptChartData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
              <div className="mt-3 space-y-1">
                {deptChartData.map((d, i) => (
                  <div key={d.name} className="flex items-center gap-2 text-xs">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: COLORS[i % COLORS.length] }} />
                    <span className="flex-1 text-slate-600 truncate">{d.name}</span>
                    <span className="font-semibold text-slate-800">{d.value}</span>
                    <div className="w-20 bg-slate-100 rounded-full h-1.5">
                      <div className="h-1.5 rounded-full" style={{ width: `${(d.value / totalAllocated) * 100}%`, background: COLORS[i % COLORS.length] }} />
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Maintenance frequency bar chart */}
        <div className="bg-white border border-border rounded-xl p-5 shadow-sm">
          <SectionHeader title="Maintenance Frequency by Asset" sub={`Most problematic: ${topAsset}`} />
          {maintChartData.length === 0 ? <EmptyState text="No maintenance data yet." /> : (
            <>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={maintChartData} layout="vertical" margin={{ top: 0, right: 20, left: 10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} width={70} />
                  <Tooltip contentStyle={{ borderRadius: 8, border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,.1)', fontSize: 12 }} />
                  <Bar dataKey="value" name="Requests" radius={[0, 4, 4, 0]} fill="#f59e0b" />
                </BarChart>
              </ResponsiveContainer>
              <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400 shrink-0" />
                Total maintenance requests: <span className="font-semibold text-slate-700 ml-1">{totalMaint}</span>
              </div>
            </>
          )}
        </div>
      </div>

      {/* ── Most-used assets + Retirement ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Most-used donut */}
        <div className="bg-white border border-border rounded-xl p-5 shadow-sm">
          <SectionHeader title="Most-Booked Resources" sub={`Top asset: ${mostBooked}`} />
          {usageChartData.length === 0 ? <EmptyState text="No booking data yet." /> : (
            <div className="flex items-center gap-6">
              <ResponsiveContainer width="50%" height={180}>
                <PieChart>
                  <Pie data={usageChartData} cx="50%" cy="50%" innerRadius={45} outerRadius={70} paddingAngle={3} dataKey="value">
                    {usageChartData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} stroke="none" />)}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: 8, border: 'none', fontSize: 12 }} formatter={(v) => [`${v} bookings`]} />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex-1 space-y-2">
                {usageChartData.map((d, i) => (
                  <div key={d.name} className="flex items-center gap-2 text-xs">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: COLORS[i % COLORS.length] }} />
                    <span className="flex-1 text-slate-600 truncate">{d.name}</span>
                    <span className="font-semibold text-slate-800">{d.value} bookings</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Nearing retirement table */}
        <div className="bg-white border border-border rounded-xl p-5 shadow-sm">
          <SectionHeader title="Assets Nearing Retirement" sub="Acquired 5+ years ago, still active" />
          {retirement.length === 0 ? <EmptyState text="No assets flagged for retirement." /> : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-slate-400 uppercase tracking-wide border-b border-border">
                    <th className="pb-2 font-medium">Asset</th>
                    <th className="pb-2 font-medium">Acquired</th>
                    <th className="pb-2 font-medium">Age</th>
                    <th className="pb-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {retirement.map((a) => {
                    const years = Math.floor((Date.now() - new Date(a.acquisition_date)) / (1000 * 60 * 60 * 24 * 365));
                    return (
                      <tr key={a.id} className="border-b border-border/60 last:border-0">
                        <td className="py-2">
                          <div className="font-medium text-slate-800">{a.asset_tag}</div>
                          <div className="text-xs text-slate-400">{a.name}</div>
                        </td>
                        <td className="py-2 text-slate-500 text-xs">{a.acquisition_date}</td>
                        <td className="py-2">
                          <span className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${
                            years >= 7 ? 'bg-red-50 text-red-600 border-red-200' : 'bg-amber-50 text-amber-600 border-amber-200'
                          }`}>
                            {years} yrs
                          </span>
                        </td>
                        <td className="py-2">
                          <span className="text-xs text-slate-500 bg-slate-50 border border-slate-200 px-2 py-0.5 rounded-full">
                            {a.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

    </div>
  );
}
