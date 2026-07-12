import { Router } from 'express';
import { supabase } from '../src/supabaseClient.js';
import { requireAuth } from '../src/authMiddleware.js';

const router = Router();

router.get('/', requireAuth, async (req, res) => {
  const { unread_only } = req.query;
  let query = supabase.from('notifications').select('*').eq('employee_id', req.user.id).order('created_at', { ascending: false });
  if (unread_only === 'true') query = query.eq('is_read', false);
  const { data, error } = await query;
  if (error) return res.status(400).json({ error: error.message });
  res.json({ notifications: data });
});

router.patch('/:id/read', requireAuth, async (req, res) => {
  const { data, error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('id', req.params.id)
    .eq('employee_id', req.user.id)
    .select()
    .single();
  if (error) return res.status(400).json({ error: error.message });
  res.json({ notification: data });
});

router.patch('/mark-all-read', requireAuth, async (req, res) => {
  const { error } = await supabase.from('notifications').update({ is_read: true }).eq('employee_id', req.user.id).eq('is_read', false);
  if (error) return res.status(400).json({ error: error.message });
  res.json({ message: 'All notifications marked read' });
});

// GET /api/notifications/activity-log - full audit trail (Screen 10)
router.get('/activity-log', requireAuth, async (req, res) => {
  const { limit = 100 } = req.query;
  const { data, error } = await supabase
    .from('activity_logs')
    .select('*, actor:actor_employee_id(id,name)')
    .order('created_at', { ascending: false })
    .limit(Number(limit));
  if (error) return res.status(400).json({ error: error.message });
  res.json({ activity_log: data });
});

export default router;
