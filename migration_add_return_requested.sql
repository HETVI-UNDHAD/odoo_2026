-- Run this in Supabase SQL Editor if you already ran supabase_schema.sql previously.
-- Adds the 'Return Requested' status to the existing allocation_status enum.
ALTER TYPE allocation_status ADD VALUE IF NOT EXISTS 'Return Requested';
