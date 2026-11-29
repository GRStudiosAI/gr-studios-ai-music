import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const SUPABASE_PROJECT_URL =
  import.meta.env.VITE_SUPABASE_URL?.trim() || 'https://erwasgrjpnyujifkgznn.supabase.co';
export const SUPABASE_STORAGE_BUCKET = 'gr-studios-media';
export const SUPABASE_MEDIA_BASE_URL = `${SUPABASE_PROJECT_URL}/storage/v1/object/public/${SUPABASE_STORAGE_BUCKET}/`;

const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();
let client: SupabaseClient | undefined;

function getClient(): SupabaseClient {
  if (!supabaseAnonKey) {
    throw new Error('VITE_SUPABASE_ANON_KEY must be configured for Supabase-backed features.');
  }
  client ??= createClient(SUPABASE_PROJECT_URL, supabaseAnonKey);
  return client;
}

export const supabase = new Proxy({} as SupabaseClient, {
  get(_target, property) {
    const currentClient = getClient();
    const value = Reflect.get(currentClient, property, currentClient);
    return typeof value === 'function' ? value.bind(currentClient) : value;
  },
});
