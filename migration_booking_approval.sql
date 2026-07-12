-- Migration: Add approval workflow to bookings
-- Run in Supabase SQL Editor

ALTER TYPE booking_status ADD VALUE IF NOT EXISTS 'Pending Approval';
ALTER TYPE booking_status ADD VALUE IF NOT EXISTS 'Rejected';
