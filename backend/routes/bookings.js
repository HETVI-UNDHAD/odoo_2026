import { Router } from 'express';
import { supabase } from '../src/supabaseClient.js';
import { requireAuth, requireRole } from '../src/authMiddleware.js';
import { logActivity, notify } from '../src/activity.js';

const router = Router();

// GET /api/bookings?asset_id=&from=&to=
router.get('/', requireAuth, async (req, res) => {
  const { asset_id, from, to } = req.query;
  let query = supabase
    .from('bookings')
    .select('*, asset:asset_id(id,asset_tag,name), booked_by_employee:booked_by(id,name)')
    .order('start_time');
  if (asset_id) query = query.eq('asset_id', asset_id);
  if (from) query = query.gte('start_time', from);
  if (to) query = query.lte('end_time', to);
  const { data, error } = await query;
  if (error) return res.status(400).json({ error: error.message });
  res.json({ bookings: data });
});

// GET /api/bookings/mine - current user's own bookings
router.get('/mine', requireAuth, async (req, res) => {
  const { data, error } = await supabase
    .from('bookings')
    .select('*, asset:asset_id(id,asset_tag,name), booked_by_employee:booked_by(id,name)')
    .eq('booked_by', req.user.id)
    .order('start_time', { ascending: false });
  if (error) return res.status(400).json({ error: error.message });
  res.json({ bookings: data });
});

// GET /api/bookings/pending - Asset Manager sees all Pending Approval bookings
router.get('/pending', requireAuth, requireRole('Admin', 'Asset Manager'), async (req, res) => {
  const { data, error } = await supabase
    .from('bookings')
    .select('*, asset:asset_id(id,asset_tag,name), booked_by_employee:booked_by(id,name)')
    .eq('status', 'Pending Approval')
    .order('start_time');
  if (error) return res.status(400).json({ error: error.message });
  res.json({ bookings: data });
});

// POST /api/bookings
// Admin/Asset Manager → Upcoming immediately (overlap-checked)
// Employee/Dept Head → Pending Approval (no overlap block yet)
router.post('/', requireAuth, async (req, res) => {
  const { asset_id, start_time, end_time, purpose } = req.body;
  if (!asset_id || !start_time || !end_time) {
    return res.status(400).json({ error: 'asset_id, start_time and end_time are required' });
  }
  if (new Date(end_time) <= new Date(start_time)) {
    return res.status(400).json({ error: 'end_time must be after start_time' });
  }

  const isManager = ['Admin', 'Asset Manager'].includes(req.user.role);

  // Only block overlap for managers booking directly as Upcoming
  if (isManager) {
    const { data: overlaps, error: overlapErr } = await supabase
      .from('bookings')
      .select('id, start_time, end_time')
      .eq('asset_id', asset_id)
      .in('status', ['Upcoming', 'Ongoing'])
      .lt('start_time', end_time)
      .gt('end_time', start_time);

    if (overlapErr) return res.status(400).json({ error: overlapErr.message });
    if (overlaps && overlaps.length > 0) {
      return res.status(409).json({
        error: 'SLOT_UNAVAILABLE',
        message: `Requested time overlaps an existing booking (${overlaps[0].start_time} - ${overlaps[0].end_time})`,
        conflicting_bookings: overlaps
      });
    }
  }

  const { data: booking, error } = await supabase
    .from('bookings')
    .insert({
      asset_id,
      booked_by: req.user.id,
      department_id: req.user.department_id,
      start_time,
      end_time,
      purpose,
      status: isManager ? 'Upcoming' : 'Pending Approval'
    })
    .select()
    .single();

  if (error) {
    if (error.code === '23P01') {
      return res.status(409).json({ error: 'SLOT_UNAVAILABLE', message: 'Slot was just booked by someone else' });
    }
    return res.status(400).json({ error: error.message });
  }

  await logActivity({ actorId: req.user.id, action: 'Booked resource', entityType: 'booking', entityId: booking.id });
  if (isManager) {
    await notify({ employeeId: req.user.id, type: 'Booking Confirmed', message: `Booking confirmed for ${start_time} - ${end_time}`, relatedEntityType: 'booking', relatedEntityId: booking.id });
  } else {
    await notify({ employeeId: req.user.id, type: 'Booking Pending', message: 'Your booking request is pending approval', relatedEntityType: 'booking', relatedEntityId: booking.id });
  }

  res.status(201).json({ booking });
});

// PATCH /api/bookings/:id/approve - Asset Manager approves a pending booking
router.patch('/:id/approve', requireAuth, requireRole('Admin', 'Asset Manager'), async (req, res) => {
  const { data: existing, error: findErr } = await supabase
    .from('bookings').select('*').eq('id', req.params.id).eq('status', 'Pending Approval').single();
  if (findErr || !existing) return res.status(404).json({ error: 'Pending booking not found' });

  // Check overlap now that it will become Upcoming
  const { data: overlaps } = await supabase
    .from('bookings')
    .select('id')
    .eq('asset_id', existing.asset_id)
    .neq('id', existing.id)
    .in('status', ['Upcoming', 'Ongoing'])
    .lt('start_time', existing.end_time)
    .gt('end_time', existing.start_time);

  if (overlaps && overlaps.length > 0) {
    return res.status(409).json({ error: 'SLOT_UNAVAILABLE', message: 'This slot now conflicts with another booking. Reject and ask the employee to rebook.' });
  }

  const { data, error } = await supabase
    .from('bookings')
    .update({ status: 'Upcoming' })
    .eq('id', req.params.id)
    .select()
    .single();
  if (error) return res.status(400).json({ error: error.message });

  await logActivity({ actorId: req.user.id, action: 'Approved booking', entityType: 'booking', entityId: data.id });
  await notify({ employeeId: existing.booked_by, type: 'Booking Approved', message: `Your booking for ${existing.start_time} - ${existing.end_time} was approved`, relatedEntityType: 'booking', relatedEntityId: data.id });

  res.json({ booking: data });
});

// PATCH /api/bookings/:id/reject - Asset Manager rejects a pending booking
router.patch('/:id/reject', requireAuth, requireRole('Admin', 'Asset Manager'), async (req, res) => {
  const { reason } = req.body;
  const { data, error } = await supabase
    .from('bookings')
    .update({ status: 'Rejected' })
    .eq('id', req.params.id)
    .eq('status', 'Pending Approval')
    .select()
    .single();
  if (error || !data) return res.status(404).json({ error: 'Pending booking not found' });

  await logActivity({ actorId: req.user.id, action: `Rejected booking${reason ? ': ' + reason : ''}`, entityType: 'booking', entityId: data.id });
  await notify({ employeeId: data.booked_by, type: 'Booking Rejected', message: reason || 'Your booking request was rejected', relatedEntityType: 'booking', relatedEntityId: data.id });

  res.json({ booking: data });
});

// PATCH /api/bookings/:id/cancel
router.patch('/:id/cancel', requireAuth, async (req, res) => {
  const { data: existing, error: findErr } = await supabase.from('bookings').select('*').eq('id', req.params.id).single();
  if (findErr || !existing) return res.status(404).json({ error: 'Booking not found' });
  const canCancel = ['Admin', 'Asset Manager'].includes(req.user.role) || existing.booked_by === req.user.id;
  if (!canCancel) return res.status(403).json({ error: 'You can only cancel your own bookings' });

  const { data, error } = await supabase
    .from('bookings')
    .update({ status: 'Cancelled' })
    .eq('id', req.params.id)
    .select()
    .single();
  if (error) return res.status(400).json({ error: error.message });
  await notify({ employeeId: data.booked_by, type: 'Booking Cancelled', message: 'Your booking was cancelled', relatedEntityType: 'booking', relatedEntityId: data.id });
  res.json({ booking: data });
});

// PATCH /api/bookings/:id/reschedule
router.patch('/:id/reschedule', requireAuth, async (req, res) => {
  const { start_time, end_time } = req.body;
  const { data: existing, error: findErr } = await supabase.from('bookings').select('*').eq('id', req.params.id).single();
  if (findErr || !existing) return res.status(404).json({ error: 'Booking not found' });
  if (existing.booked_by !== req.user.id && !['Admin', 'Asset Manager'].includes(req.user.role)) {
    return res.status(403).json({ error: 'You can only reschedule your own bookings' });
  }

  const { data: overlaps } = await supabase
    .from('bookings')
    .select('id')
    .eq('asset_id', existing.asset_id)
    .neq('id', existing.id)
    .in('status', ['Upcoming', 'Ongoing'])
    .lt('start_time', end_time)
    .gt('end_time', start_time);

  if (overlaps && overlaps.length > 0) {
    return res.status(409).json({ error: 'SLOT_UNAVAILABLE', message: 'New time overlaps an existing booking' });
  }

  const { data, error } = await supabase
    .from('bookings')
    .update({ start_time, end_time })
    .eq('id', req.params.id)
    .select()
    .single();
  if (error) return res.status(400).json({ error: error.message });
  res.json({ booking: data });
});

export default router;
