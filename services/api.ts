
import { Announcement, DashboardData, DutyShift, ClinicalMetrics } from '../types';
import { supabase } from '../lib/supabase';

export const fetchProfiles = async () => {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .order('full_name');
    
  if (error) {
    console.error("Erro ao buscar perfis:", error);
    if (error.message.includes('is_approved')) {
       throw new Error("A coluna 'is_approved' não foi encontrada na tabela 'profiles'. Adicione-a no painel do Supabase.");
    }
    throw error;
  }
  
  return (data || []).map(profile => {
    const role = (profile.role || 'user').toLowerCase();
    // Fallback caso a coluna não exista no objeto retornado
    const isApproved = profile.is_approved === true || role === 'admin';
    
    return {
      ...profile,
      is_approved: isApproved,
      role: role,
      email: profile.email || 'E-mail não registrado'
    };
  });
};

export const approveUser = async (userId: string) => {
  const { data, error } = await supabase
    .from('profiles')
    .update({ is_approved: true })
    .eq('id', userId)
    .select();
  
  if (error) {
    console.error("Erro Supabase (Approve):", error);
    if (error.message.includes('is_approved')) {
      throw new Error("A coluna 'is_approved' está faltando no banco de dados.");
    }
    throw error;
  }
  return data;
};

export const updateUserRole = async (userId: string, newRole: 'admin' | 'user') => {
  const { data, error } = await supabase
    .from('profiles')
    .update({ 
      role: newRole, 
      is_approved: true 
    })
    .eq('id', userId)
    .select();
  
  if (error) {
    console.error("Erro Supabase (UpdateRole):", error);
    if (error.message.includes('is_approved')) {
       throw new Error("Erro de banco: Coluna 'is_approved' não encontrada.");
    }
    throw error;
  }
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

    const mockClinical: ClinicalMetrics = {
      admissionsVM: [
        { month: 'Jan', value: 12 }, { month: 'Fev', value: 15 }, 
        { month: 'Mar', value: 10 }, { month: 'Abr', value: 18 },
        { month: 'Mai', value: 14 }, { month: 'Jun', value: 16 }
      ],
      avgTimeFirstTRE: 36,
      totalExtubations: 45,
      weaningSuccess: 38,
      deaths: 3,
      autoExtubations: 2,
      reintubations: 5,
      genderDist: { male: 14, female: 10 },
      avgAge: 4.5,
      avgVMTime: [
        { month: 'Jan', value: 7.2 }, { month: 'Fev', value: 6.8 }, 
        { month: 'Mar', value: 8.5 }, { month: 'Abr', value: 5.9 },
        { month: 'Mai', value: 7.0 }, { month: 'Jun', value: 6.4 }
      ],
      traqueostomies: [
        { month: 'Jan', value: 1 }, { month: 'Fev', value: 2 }, 
        { month: 'Mar', value: 0 }, { month: 'Abr', value: 3 },
        { month: 'Mai', value: 1 }, { month: 'Jun', value: 2 }
      ],
      successRate: 84.4,
      reintubationRate: 11.1,
      extubationsHistory: []
    };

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
      clinical: mockClinical,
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

export const fetchAdmissions = async (searchTerm?: string) => {
  let query = supabase
    .from('admissions')
    .select('*')
    .order('created_at', { ascending: false });

  if (searchTerm) {
    query = query.ilike('patient_name', `%${searchTerm}%`);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data;
};
