
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.7';

/**
 * CONFIGURAÇÃO DE CONEXÃO SUPABASE
 * 
 * Se o banco não estiver respondendo, verifique no painel do Supabase 
 * se as tabelas 'admissions', 'evolutions' e 'profiles' foram criadas.
 */

const supabaseUrl = 
  (window as any).process?.env?.SUPABASE_URL || 
  (window as any).process?.env?.NEXT_PUBLIC_SUPABASE_URL ||
  'https://bwuuwolbmenvqqtbcfju.supabase.co';

const supabaseAnonKey = 
  (window as any).process?.env?.SUPABASE_ANON_KEY || 
  (window as any).process?.env?.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJ3dXV3b2xibWVudnFxdGJjZmp1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk1ODIxMDcsImV4cCI6MjA4NTE1ODEwN30.9xx5MKUBLpqSsqpXB2tsBTkgbambEIktrVHT77Xioi0';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    storage: window.localStorage,
    autoRefreshToken: true,
    detectSessionInUrl: true
  },
  global: {
    headers: { 'x-application-name': 'portal-uti-ped' }
  }
});
