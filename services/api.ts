
import { Announcement, DashboardData, DutyShift, ClinicalMetrics } from '../types';
import { supabase } from '../lib/supabase';

// ... (outras funções existentes mantidas)

export const fetchProfiles = async () => {
  const { data, error } = await supabase.from('profiles').select('*').order('full_name');
  if (error) throw error;
  return (data || []).map(p => ({
    ...p,
    is_approved: p.is_approved === true || p.role === 'admin',
    role: (p.role || 'user').toLowerCase(),
    email: p.email || 'E-mail não registrado'
  }));
};

export const approveUser = async (userId: string) => {
  const { data, error } = await supabase.from('profiles').update({ is_approved: true }).eq('id', userId).select();
  if (error) throw error;
  return data;
};

export const updateUserRole = async (userId: string, newRole: 'admin' | 'user') => {
  const { data, error } = await supabase.from('profiles').update({ role: newRole, is_approved: true }).eq('id', userId).select();
  if (error) throw error;
  return data;
};

export const fetchGlobalRoster = async (monthYear: string): Promise<DutyShift[]> => {
  const { data, error } = await supabase.from('roster').select('*').eq('month_year', monthYear);
  if (error) return [];
  return data.map(item => ({ id: item.id, date: item.date, period: item.period, staff: item.staff }));
};

export const fetchAnnouncements = async (): Promise<Announcement[]> => {
  const { data, error } = await supabase.from('announcements').select('*').order('created_at', { ascending: false });
  if (error) return [];
  return data.map(item => ({
    id: item.id,
    titulo: item.title,
    mensagem: item.message,
    prioridade: item.priority,
    ativo: item.active,
    data: new Date(item.created_at).toLocaleDateString('pt-BR')
  }));
};

export const createAnnouncement = async (title: string, message: string, priority: string) => {
  const { data, error } = await supabase.from('announcements').insert([{ title, message, priority, active: true }]);
  if (error) throw error;
  return data;
};

export const deleteAnnouncement = async (id: number) => {
  const { error } = await supabase.from('announcements').delete().eq('id', id);
  if (error) throw error;
};

// --- FUNÇÃO DE ANALYTICS REAIS COM FILTRO DE MÊS/ANO ---
export const fetchRealAnalytics = async (month: number, year: number) => {
  // Criar range de datas para o mês selecionado
  const startDate = new Date(year, month, 1).toISOString();
  const endDate = new Date(year, month + 1, 0, 23, 59, 59).toISOString();

  const { data: admissions, error } = await supabase
    .from('admissions')
    .select('*')
    .gte('created_at', startDate)
    .lte('created_at', endDate);

  if (error) throw error;

  const total = admissions.length;
  if (total === 0) return null;

  // Processamento de Gênero
  const male = admissions.filter(a => a.gender === 'M').length;
  const female = admissions.filter(a => a.gender === 'F').length;

  // Processamento de Idade
  const ages = admissions.map(a => {
    const match = a.age.match(/\d+/);
    return match ? parseInt(match[0]) : 0;
  });
  const avgAge = ages.reduce((a, b) => a + b, 0) / total;

  // Respiratório
  const inVM = admissions.filter(a => a.is_vm).length;
  const spont = total - inVM;
  
  // Motor
  const avgIMS = admissions.reduce((acc, a) => acc + (a.ims_score || 0), 0) / total;
  const avgMRC = admissions.reduce((acc, a) => acc + (a.mrc_score || 0), 0) / total;

  return {
    general: {
      total,
      male,
      female,
      avgAge: avgAge.toFixed(1)
    },
    respiratory: {
      inVM,
      spont,
      vmPercent: ((inVM / total) * 100).toFixed(1)
    },
    motor: {
      avgIMS: avgIMS.toFixed(1),
      avgMRC: avgMRC.toFixed(1)
    }
  };
};

export const fetchDashboardData = async (): Promise<DashboardData | null> => {
  try {
    const { data, error } = await supabase.from('unit_stats').select('*').single();
    if (error) throw error;
    
    const mockClinical: ClinicalMetrics = {
      admissionsVM: [{ month: 'Jan', value: 12 }, { month: 'Fev', value: 15 }, { month: 'Mar', value: 10 }, { month: 'Abr', value: 18 }, { month: 'Mai', value: 14 }, { month: 'Jun', value: 16 }],
      avgTimeFirstTRE: 36,
      totalExtubations: 45,
      weaningSuccess: 38,
      deaths: 3,
      autoExtubations: 2,
      reintubations: 5,
      genderDist: { male: 14, female: 10 },
      avgAge: 4.5,
      avgVMTime: [{ month: 'Jan', value: 7.2 }, { month: 'Fev', value: 6.8 }, { month: 'Mar', value: 8.5 }, { month: 'Abr', value: 5.9 }, { month: 'Mai', value: 7.0 }, { month: 'Jun', value: 6.4 }],
      traqueostomies: [{ month: 'Jan', value: 1 }, { month: 'Fev', value: 2 }, { month: 'Mar', value: 0 }, { month: 'Abr', value: 3 }, { month: 'Mai', value: 1 }, { month: 'Jun', value: 2 }],
      successRate: 84.4,
      reintubationRate: 11.1,
      extubationsHistory: []
    };

    return {
      activePatients: data.active_patients,
      occupancyRate: data.occupancy_rate,
      extubations: { total: data.total_extubations, success: data.success_extubations, fail: data.fail_extubations },
      avgAge: data.avg_age,
      mvTime: [5, 8, 12, 4, 7, 9],
      admissions: [12, 15, 10, 18, 14, 16],
      userStats: { total: 24, activeToday: 6, byRole: [], recentActivity: [] },
      clinical: mockClinical,
      inventory: [],
      roster: [],
      protocols: []
    };
  } catch (error) {
    return null;
  }
};

export const saveAdmission = async (admissionData: any) => {
  const { data, error } = await supabase.from('admissions').insert([admissionData]);
  if (error) throw error;
  return data;
};

export const fetchAdmissions = async (searchTerm?: string) => {
  let query = supabase.from('admissions').select('*').order('created_at', { ascending: false });
  if (searchTerm) query = query.ilike('patient_name', `%${searchTerm}%`);
  const { data, error } = await query;
  if (error) throw error;
  return data;
};

export const saveEvolution = async (evolutionData: any) => {
  const { data, error } = await supabase.from('evolutions').insert([evolutionData]);
  if (error) throw error;
  return data;
};

export const fetchStaffCatalog = async () => {
  const { data, error } = await supabase.from('staff_catalog').select('*').order('name', { ascending: true });
  if (error) return [];
  return data || [];
};

export const addStaffToCatalog = async (name: string, type: 'medico' | 'enfermeiro') => {
  const { data, error } = await supabase.from('staff_catalog').insert([{ name: name.trim(), type }]).select();
  if (error) throw error;
  return data;
};

export const removeStaffFromCatalog = async (id: number) => {
  const { error } = await supabase.from('staff_catalog').delete().eq('id', id);
  if (error) throw error;
};
