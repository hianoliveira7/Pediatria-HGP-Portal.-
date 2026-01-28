
import { Announcement, DashboardData, DutyShift } from '../types';
import { supabase } from '../lib/supabase';

export const fetchProfiles = async () => {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name, role, email, avatar_url')
      .order('full_name');
    
    if (error) {
      console.error("Erro ao buscar perfis no Supabase:", error);
      throw error;
    }
    
    if (!data || data.length === 0) {
      console.warn("Aviso: Nenhum perfil encontrado na tabela 'profiles'.");
      return [];
    }
    
    return data;
  } catch (err) {
    console.error("Falha crítica na API fetchProfiles:", err);
    return [];
  }
};

export const fetchSingleProfile = async (userId: string) => {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();
  if (error) throw error;
  return data;
};

export const updateUserProfile = async (userId: string, updates: { full_name?: string, avatar_url?: string, role?: string }) => {
  const { error } = await supabase
    .from('profiles')
    .update(updates)
    .eq('id', userId);
  if (error) throw error;
};

export const uploadAvatar = async (userId: string, file: File): Promise<string> => {
  const fileExt = file.name.split('.').pop();
  const fileName = `${userId}-${Date.now()}.${fileExt}`;
  const filePath = `avatars/${fileName}`;

  // Tenta fazer o upload para o bucket 'avatars'
  const { error: uploadError } = await supabase.storage
    .from('avatars')
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: true
    });

  if (uploadError) {
    console.error("Erro detalhado no Storage:", uploadError);
    if (uploadError.message.includes("not found")) {
      throw new Error("O bucket 'avatars' não foi encontrado. Vá em Storage > New Bucket e crie um chamado 'avatars' como PUBLIC.");
    }
    throw uploadError;
  }

  const { data } = supabase.storage
    .from('avatars')
    .getPublicUrl(filePath);

  return data.publicUrl;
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
