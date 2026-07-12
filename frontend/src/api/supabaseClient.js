import { createClient } from '@supabase/supabase-js';

// Frontend uses the ANON key only, and only for auth (sign in/up/session).
// All data reads/writes go through our Express backend, which uses the
// service role key and enforces role-based business rules.
export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);
