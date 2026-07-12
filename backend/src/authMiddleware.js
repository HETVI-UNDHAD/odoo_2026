import { supabase } from './supabaseClient.js';

/**
 * Verifies the Supabase JWT sent from the frontend (Authorization: Bearer <token>),
 * then loads the matching row from `employees` so req.user has role/department info.
 * This is what makes role-based workflows possible without letting the client
 * self-assign a role.
 */
export async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!token) return res.status(401).json({ error: 'Missing bearer token' });

    const { data: userData, error: userErr } = await supabase.auth.getUser(token);
    if (userErr || !userData?.user) {
      return res.status(401).json({ error: 'Invalid or expired session' });
    }

    const { data: employee, error: empErr } = await supabase
      .from('employees')
      .select('*')
      .eq('auth_user_id', userData.user.id)
      .single();

    if (empErr || !employee) {
      return res.status(403).json({ error: 'No employee profile linked to this account' });
    }
    if (employee.status !== 'Active') {
      return res.status(403).json({ error: 'Account is deactivated' });
    }

    req.user = employee; // { id, name, email, department_id, role, status }
    next();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Auth check failed' });
  }
}

/** Restricts a route to a set of roles, e.g. requireRole('Admin') */
export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: `Requires role: ${allowedRoles.join(' or ')}` });
    }
    next();
  };
}
