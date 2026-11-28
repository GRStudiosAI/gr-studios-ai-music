import { createClient } from '@supabase/supabase-js';

export const SUPABASE_PROJECT_URL = 'https://erwasgrjpnyujifkgznn.supabase.co';
export const SUPABASE_STORAGE_BUCKET = 'gr-studios-media';
export const SUPABASE_MEDIA_BASE_URL = `${SUPABASE_PROJECT_URL}/storage/v1/object/public/${SUPABASE_STORAGE_BUCKET}/`;

// Safely access environment variables with production fallback
const envUrl = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env.VITE_SUPABASE_URL : undefined;
const envAnonKey = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env.VITE_SUPABASE_ANON_KEY : undefined;

const supabaseUrl = (envUrl || '').trim() || SUPABASE_PROJECT_URL;
const supabaseAnonKey = (envAnonKey || '').trim() || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVyd2FzZ3JqcG55dWppZmtnem5uIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MDAwMDAwMDAsImV4cCI6MjAyMDA0MDAwMH0.placeholder';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
