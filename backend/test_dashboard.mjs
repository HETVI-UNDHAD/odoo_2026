import dotenv from 'dotenv';
dotenv.config();
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { autoRefreshToken: false, persistSession: false } }
);

const today = () => new Date().toISOString().slice(0, 10);

async function count(table, filters = {}) {
  let q = supabase.from(table).select('*', { count: 'exact', head: true });
  for (const [key, val] of Object.entries(filters)) {
    if (key === '_lt') {
      for (const [col, v] of Object.entries(val)) q = q.lt(col, v);
    } else if (key === '_in') {
      for (const [col, v] of Object.entries(val)) q = q.in(col, v);
    } else {
      q = q.eq(key, val);
    }
  }
  const { count: c, error } = await q;
  if (error) { console.error('  ERROR:', table, JSON.stringify(filters), '->', error.message); return 0; }
  return c || 0;
}

async function run() {
  console.log('\n=== Table access test ===');
  const tables = ['assets','allocations','bookings','activity_logs','maintenance_requests','audit_cycles','employees','departments','notifications'];
  for (const t of tables) {
    const { count: c, error } = await supabase.from(t).select('*', { count: 'exact', head: true });
    console.log(t.padEnd(25), error ? 'FAIL: ' + error.message : 'OK  count=' + c);
  }

  console.log('\n=== Dashboard summary simulation (Admin) ===');
  try {
    const [a,b,c,d,e,f,g] = await Promise.all([
      count('assets',      { status: 'Available' }),
      count('assets',      { status: 'Allocated' }),
      count('assets',      { status: 'Under Maintenance' }),
      count('bookings',    { status: 'Upcoming' }),
      count('allocations', { status: 'Transfer Requested' }),
      count('allocations', { status: 'Active' }),
      count('allocations', { status: 'Active', _lt: { expected_return_date: today() } }),
    ]);
    console.log({ assets_available:a, assets_allocated:b, maintenance_today:c, active_bookings:d, pending_transfers:e, upcoming_returns:f, overdue_returns:g });
  } catch(err) {
    console.error('SUMMARY FAILED:', err.message);
  }

  console.log('\n=== Recent activity ===');
  const { data, error } = await supabase
    .from('activity_logs')
    .select('*, actor:actor_employee_id(id,name)')
    .order('created_at', { ascending: false })
    .limit(5);
  if (error) console.error('FAIL:', error.message);
  else console.log('OK, rows:', data.length);
}

run();
