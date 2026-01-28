
import { Announcement, DashboardData, DutyShift } from '../types';
import { supabase } from '../lib/supabase';

export const fetchProfiles = async () => {
  const { data, error } = await supabase
    .from('profiles')
    .select('full_name, role')
    .order('full_name');
  if (error) throw error;
  return data;
};

export const fetchGlobalRoster = async (monthYear: string): Promise<DutyShift[]> => {
  const { data, error } = await supabase
    .from('roster')
    .select('*')
    .eq('month_year', monthYear);
  
  if (error) {
    console.error("Erro ao buscar escala:", error);
    return [];
  }
  return data.map(item => ({
    id: item.id,
    date: item.date,
    period: item.period,
    staff: item.staff
  }));
};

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

export const createAnnouncement = async (title: string, message: string, priority: string) => {
  const { data, error } = await supabase
    .from('announcements')
    .insert([{ title, message, priority, active: true }]);
  if (error) throw error;
  return data;
};

export const deleteAnnouncement = async (id: number) => {
  const { error } = await supabase
    .from('announcements')
    .delete()
    .eq('id', id);
  if (error) throw error;
};

export const fetchDashboardData = async (): Promise<DashboardData | null> => {
  try {
    const { data, error } = await supabase
      .from('unit_stats')
      .select('*')
      .single();

    if (error) throw error;

    return {
      activePatients: data.active_patients,
      occupancyRate: data.occupancy_rate,
      extubations: {
        total: data.total_extubations,
        success: data.success_extubations,
        fail: data.fail_extubations
      },
      avgAge: data.avg_age,
      mvTime: [5, 8, 12, 4, 7, 9],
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

export const saveAdmission = async (admissionData: any) => {
  const { data, error } = await supabase
    .from('admissions')
    .insert([admissionData]);
    
  if (error) {
    console.error("Erro ao salvar admissão:", error);
    throw error;
  }
  return data;
};

/**
 * Busca a admissão mais recente de um leito específico em um posto
 */
export const fetchLatestAdmissionByBed = async (posto: string, leito: string) => {
  const { data, error } = await supabase
    .from('admissions')
    .select('*')
    .eq('posto', posto)
    .eq('leito', leito)
    .order('created_at', { ascending: false })
    .limit(1)
    .single();

  if (error) {
    if (error.code === 'PGRST116') return null; // Registro não encontrado
    throw error;
  }
  return data;
};
