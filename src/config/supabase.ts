import { createClient } from '@supabase/supabase-js';

// ⚠️ Replace these with your actual Supabase credentials
// Get them from: https://app.supabase.com/project/YOUR_PROJECT/settings/api
const SUPABASE_URL = 'https://vsuotjrcwuiodtxiiuoh.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZzdW90anJjd3Vpb2R0eGlpdW9oIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjI0NDk5MTksImV4cCI6MjA3ODAyNTkxOX0.VWe8Qt1cFNdHLibx4e08X7E5drqoab8_lm6HL0bePWY';

// Create and export the Supabase client
export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

