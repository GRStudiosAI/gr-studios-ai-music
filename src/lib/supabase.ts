import { createClient } from '@supabase/supabase-js';

export const SUPABASE_PROJECT_URL = 'https://erwasgrjpnyujifkgznn.supabase.co';
export const SUPABASE_STORAGE_BUCKET = 'gr-studios-media';
export const SUPABASE_MEDIA_BASE_URL = `${SUPABASE_PROJECT_URL}/storage/v1/object/public/${SUPABASE_STORAGE_BUCKET}/`;

// The project URL is public configuration; the public anon key must be configured.
const envUrl = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env.VITE_SUPABASE_URL : undefined;
const envAnonKey = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env.VITE_SUPABASE_ANON_KEY : undefined;

const supabaseUrl = (envUrl || '').trim() || SUPABASE_PROJECT_URL;
const supabaseAnonKey = (envAnonKey || '').trim();

if (!supabaseAnonKey) {
  throw new Error('VITE_SUPABASE_ANON_KEY must be configured for Music.');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
