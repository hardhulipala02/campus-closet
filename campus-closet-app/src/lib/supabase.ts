import { createClient } from '@supabase/supabase-js';

// Pull the keys dynamically from your hidden .env file
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

// Fail early with a clear warning if someone forgets to set up their .env file
if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    '🚨 Missing Supabase Environment Variables! Make sure you created a local .env file with EXPO_PUBLIC_ prefixes.'
  );
}

// Initialize the secure walkie-talkie bridge
export const supabase = createClient(supabaseUrl, supabaseAnonKey);