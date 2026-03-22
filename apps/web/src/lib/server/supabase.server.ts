import { createClient } from '@supabase/supabase-js';
import { env } from '$env/dynamic/private';
import type { Database } from '$lib/generated/database.types';

const url = env.SUPABASE_URL;
const key = env.SUPABASE_SERVICE_ROLE_KEY;

export const supabaseAdmin = url && key ? createClient<Database>(url, key) : null;

if (!supabaseAdmin) {
  console.warn('[aigora] SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY not set — Supabase disabled');
}
