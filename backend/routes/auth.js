import { Router } from 'express';
import { supabase } from '../src/supabaseClient.js';
import { requireAuth } from '../src/authMiddleware.js';

const router = Router();

// POST /api/auth/signup
// Creates a Supabase auth user AND an `employees` row with role hard-coded
// to 'Employee'. No role is ever accepted from the client here.
router.post('/signup', async (req, res) => {
  const { name, email, password, department_id } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ error: 'name, email and password are required' });
  }

  const { data: authData, error: authError } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true
  });
  if (authError) return res.status(400).json({ error: authError.message });

  const { data: employee, error: empError } = await supabase
    .from('employees')
    .insert({
      auth_user_id: authData.user.id,
      name,
      email,
      department_id: department_id || null,
      role: 'Employee' // hard-coded: signup can never self-assign a role
    })
    .select()
    .single();

  if (empError) {
    // roll back the auth user if employee creation failed
    await supabase.auth.admin.deleteUser(authData.user.id);
    return res.status(400).json({ error: empError.message });
  }

  res.status(201).json({ employee });
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return res.status(401).json({ error: error.message });

  const { data: employee } = await supabase
    .from('employees')
    .select('*')
    .eq('auth_user_id', data.user.id)
    .single();

  res.json({ session: data.session, employee });
});

// POST /api/auth/forgot-password
router.post('/forgot-password', async (req, res) => {
  const { email } = req.body;
  const { error } = await supabase.auth.resetPasswordForEmail(email);
  if (error) return res.status(400).json({ error: error.message });
  res.json({ message: 'Password reset email sent' });
});

// GET /api/auth/me - validates session, returns employee profile
router.get('/me', requireAuth, async (req, res) => {
  res.json({ employee: req.user });
});

export default router;
