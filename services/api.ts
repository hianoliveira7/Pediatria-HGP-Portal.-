
import { Announcement, DashboardData } from '../types';
import { supabase } from '../lib/supabase';

export const fetchAnnouncements = async (): Promise<Announcement[]> => {
  try {
    const { data, error } = await supabase
      .from('announcements')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;

    return data.map(item => ({
      id: item.id,
      titulo: item.title,
      mensagem: item.message,
      prioridade: item.priority,
      ativo: item.active,
      data: new Date(item.created_at).toLocaleDateString('pt-BR')
    }));
  } catch (error) {
    console.error('Erro ao buscar avisos no Supabase:', error);
    return [];
  }
};

export const fetchDashboardData = async (): Promise<DashboardData | null> => {
  try {
    const { data, error } = await supabase
      .from('unit_stats')
      .select('*')
      .single();

    if (error) throw error;

    // Mapeia os dados do Supabase para o formato esperado pelo app
    return {
      activePatients: data.active_patients,
      occupancyRate: data.occupancy_rate,
      extubations: {
        total: data.total_extubations,
        success: data.success_extubations,
        fail: data.fail_extubations
      },
      avgAge: data.avg_age,
      mvTime: [5, 8, 12, 4, 7, 9], // Exemplos estáticos ou podem vir de outra tabela
      admissions: [12, 15, 10, 18, 14, 16],
      userStats: {
        total: 24,
        activeToday: 6,
        byRole: [],
        recentActivity: []
      },
      clinical: {} as any,
      inventory: [],
      roster: [],
      protocols: []
    };
  } catch (error) {
    console.error('Erro ao buscar indicadores no Supabase:', error);
    return null;
  }
};
