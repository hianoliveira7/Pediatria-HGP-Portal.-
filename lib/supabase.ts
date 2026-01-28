
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.7';

// Substitua pelas suas credenciais do Supabase no ambiente de desenvolvimento
// Em produção, estas variáveis devem estar configuradas no ambiente.
const supabaseUrl = (window as any).process?.env?.SUPABASE_URL || 'https://sua-url.supabase.co';
const supabaseAnonKey = (window as any).process?.env?.SUPABASE_ANON_KEY || 'sua-chave-anon';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
