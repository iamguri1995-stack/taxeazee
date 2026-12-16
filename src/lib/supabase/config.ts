// Public project values (safe to ship: the browser receives them anyway; data is protected by RLS).
// Environment variables override them, e.g. for local development.
const DEFAULT_URL = "https://bptvupllkcqtnbpkhzfm.supabase.co";
const DEFAULT_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJwdHZ1cGxsa2NxdG5icGtoemZtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc0MzQzNzUsImV4cCI6MjExMzAxMDM3NX0.4joJBuBzZZaRhuCcI56a9KoZ3JjOXyz5yBNgCCFhlyg";
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || DEFAULT_URL;
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || DEFAULT_ANON_KEY;
export const isSupabaseConfigured = () => Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
export const isAdminConfigured = () => Boolean(isSupabaseConfigured() && process.env.SUPABASE_SERVICE_ROLE_KEY);
