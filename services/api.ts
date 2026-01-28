
import { Announcement, DashboardData } from '../types';
import { supabase } from '../lib/supabase';

// Mantemos o cache para não sobrecarregar o Supabase, mas com duração menor
let cache: { data: Announcement[]; timestamp: number } | null = null;
const CACHE_DURATION = 1 * 60 * 1000; // 1 minuto

export const fetchAnnouncements = async (): Promise<Announcement[]> => {
  if (cache && (Date.now() - cache.timestamp < CACHE_DURATION)) {
    return cache.data;
  }

  try {
    const { data, error } = await supabase
      .from('announcements')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;

    const mappedData: Announcement[] = data.map(item => ({
      id: item.id,
      titulo: item.title,
      mensagem: item.message,
      prioridade: item.priority,
      ativo: item.active,
      data: new Date(item.created_at).toLocaleDateString('pt-BR')
    }));

    cache = {
      data: mappedData,
      timestamp: Date.now()
    };
    
    return mappedData;
  } catch (error) {
    console.error('Erro ao buscar avisos no Supabase:', error);
    return cache ? cache.data : [];
  }
};

export const fetchDashboardData = async (): Promise<DashboardData | null> => {
  // Nota: Esta função ainda pode apontar para o Google Script se os indicadores
  // vierem de planilhas complexas, ou você pode migrar para Supabase futuramente.
  const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbwzLoxoCyasiwLQm5Jr2DgTluNVPghIu0Sn5w3pnIpemmFZzCYKyt1PjYDCNkUvEFAeyA/exec';
  try {
    const response = await fetch(SCRIPT_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: 'action=getDashboard',
    });
    const result = await response.json();
    if (result.success && result.data) return result.data;
    return null;
  } catch (error) {
    console.error('API Error (Dashboard):', error);
    return null;
  }
};
