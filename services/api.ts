
import { Announcement, DashboardData, DutyShift, ClinicalMetrics, DetailedPatientMetric, DocumentItem } from '../types';
import { supabase } from '../lib/supabase';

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

export const fetchUserProfile = async (userId: string) => {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).single();
  if (error) throw error;
  return data;
};

export const updateUserProfile = async (
  userId: string, 
  updates: any
) => {
  const { data, error } = await supabase.from('profiles').update(updates).eq('id', userId).select();
  if (error) throw error;
  return data;
};

export const updateUserPassword = async (newPassword: string) => {
  const { data, error } = await supabase.auth.updateUser({
    password: newPassword
  });
  if (error) throw error;
  return data;
};

export const uploadUserAvatar = async (userId: string, file: File) => {
  const fileExt = file.name.split('.').pop();
  const fileName = `${userId}-${Math.random()}.${fileExt}`;
  const filePath = `${fileName}`;

  const { error: uploadError } = await supabase.storage
    .from('avatars')
    .upload(filePath, file);

  if (uploadError) throw uploadError;

  const { data } = supabase.storage.from('avatars').getPublicUrl(filePath);
  return data.publicUrl;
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

export const saveGlobalRoster = async (monthYear: string, shifts: DutyShift[]) => {
  // Deletar a escala antiga do mês para substituir pela nova (Upsert manual para garantir limpeza)
  await supabase.from('roster').delete().eq('month_year', monthYear);
  
  const payload = shifts.map(s => ({
    month_year: monthYear,
    date: s.date,
    period: s.period,
    staff: s.staff
  }));

  const { data, error } = await supabase.from('roster').insert(payload).select();
  if (error) throw error;
  return data;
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

export const toggleAnnouncementStatus = async (id: number, currentStatus: boolean) => {
  const { error } = await supabase.from('announcements').update({ active: !currentStatus }).eq('id', id);
  if (error) throw error;
};

// --- FUNÇÕES DA BIBLIOTECA ---

export const fetchDocuments = async (): Promise<DocumentItem[]> => {
  const { data, error } = await supabase.from('documents').select('*').order('created_at', { ascending: false });
  if (error) {
      console.warn("Erro ao buscar documentos:", error.message);
      return [];
  }
  return data || [];
};

export const uploadDocument = async (file: File, category: 'protocolo' | 'estudo', folder: string) => {
  const fileExt = file.name.split('.').pop();
  const fileName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.]/g, '_')}`;
  const filePath = `${category}/${fileName}`;

  // 1. Upload para o Storage
  const { error: uploadError } = await supabase.storage
    .from('documents')
    .upload(filePath, file);

  if (uploadError) throw uploadError;

  // 2. Pegar URL pública
  const { data: { publicUrl } } = supabase.storage.from('documents').getPublicUrl(filePath);

  // 3. Salvar metadados na tabela 'documents'
  const { data, error: dbError } = await supabase.from('documents').insert([{
    title: file.name.replace('.pdf', '').replace('.PDF', ''),
    file_path: publicUrl,
    category: category,
    folder_name: folder || 'Geral'
  }]).select();

  if (dbError) throw dbError;
  return data;
};

export const deleteDocument = async (id: string, filePath: string) => {
  const pathParts = filePath.split('/documents/');
  const storagePath = pathParts[pathParts.length - 1];

  if (storagePath) {
    await supabase.storage.from('documents').remove([storagePath]);
  }

  const { error } = await supabase.from('documents').delete().eq('id', id);
  if (error) throw error;
};

// --- ANALYTICS ---

export const fetchRealAnalytics = async (month: number, year: number) => {
  const startDate = new Date(year, month, 1).toISOString();
  const lastDayOfMonth = new Date(year, month + 1, 0); 
  const endDate = lastDayOfMonth.toISOString();
  const lookBackDate = new Date(year, month - 3, 1).toISOString();
  
  const { data: admissions, error: admError } = await supabase.from('admissions').select('*').gte('created_at', lookBackDate);
  if (admError) throw admError;

  const { data: evolutions, error: evoError } = await supabase.from('evolutions').select('*').gte('created_at', startDate).lte('created_at', endDate).order('created_at', { ascending: true });
  if (evoError) throw evoError;

  const activeAdmissionIds = new Set([
    ...admissions.filter(a => a.created_at >= startDate && a.created_at <= endDate).map(a => a.id),
    ...evolutions.map(e => e.admission_id)
  ]);

  const activePatients = admissions.filter(a => activeAdmissionIds.has(a.id));
  const totalAdmissionsMonth = admissions.filter(a => a.created_at >= startDate && a.created_at <= endDate).length;
  if (activePatients.length === 0 && totalAdmissionsMonth === 0) return null;

  const admissionsInMonth = admissions.filter(a => a.created_at >= startDate && a.created_at <= endDate);
  const male = admissionsInMonth.filter(a => a.gender === 'M').length;
  const female = admissionsInMonth.filter(a => a.gender === 'F').length;
  const totalAge = admissionsInMonth.reduce((acc, curr) => acc + (parseInt(curr.age) || 0), 0);
  const avgAge = admissionsInMonth.length > 0 ? (totalAge / admissionsInMonth.length).toFixed(1) : '0';

  return {
    block1: { total: totalAdmissionsMonth, male, female, avgAge },
    block2: { inVM: 0, spont: 0, avgTime: '0', avgTimeFirstTRE: '0', successWean: 0, failures: 0, tqt: 0, reintubations: 0 },
    block3: { male: 0, female: 0, avgAge: '0', mortality: '0' },
    block4: { admission: '0', outcome: '0', gain: '0' },
    block5: { admission: '0', outcome: '0', gain: '0' },
    mobilizationLighthouse: { green: 0, yellow: 0, red: 0 },
    avgTimeEarlyMobility: '0',
    extubationRiskMatrix: [],
    patientList: []
  };
};

export const fetchDashboardData = async (): Promise<DashboardData | null> => {
  return null; 
};

export const saveAdmission = async (admissionData: any) => {
  const { data, error } = await supabase.from('admissions').insert([admissionData]);
  if (error) throw error;
  return data;
};

export const updateAdmission = async (id: string, updates: any) => {
  const { data, error } = await supabase.from('admissions').update(updates).eq('id', id);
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

export const fetchActivePatientByBed = async (posto: string, leito: string) => {
  const { data: admissions, error } = await supabase.from('admissions').select('*').eq('posto', posto).eq('leito', leito).order('created_at', { ascending: false }).limit(1);
  if (error || !admissions || admissions.length === 0) return null;
  return admissions[0];
};

export const fetchStaffCatalog = async () => {
  const { data, error } = await supabase.from('staff_catalog').select('*').order('name');
  return error ? [] : data;
};

export const addStaffToCatalog = async (name: string, type: 'medico' | 'enfermeiro') => {
  const { data, error } = await supabase.from('staff_catalog').insert([{ name, type }]).select();
  if (error) throw error;
  return data;
};

export const removeStaffFromCatalog = async (id: number) => {
  const { error } = await supabase.from('staff_catalog').delete().eq('id', id);
  if (error) throw error;
};

export const fetchConducts = async () => {
  const { data, error } = await supabase.from('conducts').select('*').order('name');
  return error ? [] : data;
};

export const addConduct = async (name: string, type: 'motora' | 'respiratoria') => {
  const { data, error } = await supabase.from('conducts').insert([{ name, type }]).select();
  if (error) throw error;
  return data;
};

export const deleteConduct = async (id: number) => {
  const { error } = await supabase.from('conducts').delete().eq('id', id);
  if (error) throw error;
};

export const bulkAddConducts = async (conducts: {name: string, type: string}[]) => {
  const { data, error } = await supabase.from('conducts').insert(conducts).select();
  if (error) throw error;
  return data;
};

export const saveEvolution = async (evolutionData: any) => {
  const { data, error } = await supabase.from('evolutions').insert([evolutionData]).select();
  if (error) throw error;
  return data;
};

export const fetchLastEvolution = async (admissionId: string) => {
  const { data, error } = await supabase.from('evolutions').select('*').eq('admission_id', admissionId).order('created_at', { ascending: false }).limit(1).single();
  return error ? null : data;
};

export const fetchSheetConfig = async () => {
    const { data, error } = await supabase.from('sheet_config').select('*').order('id');
    return error ? [] : data;
};
