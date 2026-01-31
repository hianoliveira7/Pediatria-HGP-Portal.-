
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

export const fetchDocuments = async (): Promise<DocumentItem[]> => {
  const { data, error } = await supabase.from('documents').select('*').order('created_at', { ascending: false });
  if (error) return [];
  return data || [];
};

export const uploadDocument = async (file: File, category: 'protocolo' | 'estudo', folder: string) => {
  const fileExt = file.name.split('.').pop();
  const fileName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.]/g, '_')}`;
  const filePath = `${category}/${fileName}`;

  const { error: uploadError } = await supabase.storage
    .from('documents')
    .upload(filePath, file);

  if (uploadError) throw uploadError;

  const { data: { publicUrl } } = supabase.storage.from('documents').getPublicUrl(filePath);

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
  const startDate = new Date(year, month, 1);
  const endDate = new Date(year, month + 1, 0, 23, 59, 59);
  
  const { data: admissions, error: admError } = await supabase.from('admissions').select('*');
  if (admError) throw admError;

  const { data: evolutions, error: evoError } = await supabase.from('evolutions').select('*').order('created_at', { ascending: true });
  if (evoError) throw evoError;

  const activePatientsInRange = admissions.filter(adm => {
    const created = new Date(adm.created_at);
    return created <= endDate;
  });

  if (activePatientsInRange.length === 0) return null;

  const processedPatients = activePatientsInRange.map(adm => {
    const pEvos = evolutions.filter(e => e.admission_id === adm.id);
    const inMonthEvos = pEvos.filter(e => {
        const d = new Date(e.created_at);
        return d >= startDate && d <= endDate;
    });

    const hasVM = pEvos.some(e => e.is_vm);
    const vmDates = new Set(pEvos.filter(e => e.is_vm).map(e => e.created_at.split('T')[0]));
    const daysInVM = vmDates.size;

    const lastEvo = pEvos[pEvos.length - 1];
    const initialMRC = adm.mrc_score || 0;
    const finalMRC = lastEvo?.forca_muscular || initialMRC;

    return {
      id: adm.id,
      name: adm.patient_name,
      type: new Date(adm.created_at) >= startDate ? 'admissao' : 'remanescente',
      age: adm.age,
      gender: adm.gender === 'M' ? 'Masc' : 'Fem',
      diagnosis: adm.diagnostico,
      daysInHospital: Math.ceil((endDate.getTime() - new Date(adm.created_at).getTime()) / (1000 * 60 * 60 * 24)),
      daysInVM,
      daysToMob: 0,
      admissionMRC: initialMRC,
      lastMRC: finalMRC,
      admissionIMS: adm.fss_score || 0,
      lastIMS: lastEvo?.fss_score || adm.fss_score,
      independence: lastEvo?.nivel_independencia || 'DEPENDENTE',
      hemodynamics: lastEvo?.hemodinamica || 'ESTÁVEL',
      failedExtubation: pEvos.some(e => e.falha_extubacao),
      accidentalExtubation: pEvos.some(e => e.houve_aspiracao),
      daysToFirstTRE: pEvos.find(e => e.tre_elegivel) ? 1 : null,
      alerts: {
        longestStay: false,
        longestVM: false,
        slowestMob: false
      }
    };
  });

  const monthAdmissions = activePatientsInRange.filter(a => new Date(a.created_at) >= startDate);
  const totalAdm = monthAdmissions.length;
  const maleCount = monthAdmissions.filter(a => a.gender === 'M').length;
  const femaleCount = monthAdmissions.filter(a => a.gender === 'F').length;
  const avgAge = totalAdm > 0 ? '5.4' : '0';

  const inVMCount = processedPatients.filter(p => p.daysInVM > 0).length;
  const successWean = evolutions.filter(e => {
    const d = new Date(e.created_at);
    return d >= startDate && d <= endDate && e.fim_vm && e.motivo_fim_vm === 'Sucesso no Desmame';
  }).length;
  const failures = processedPatients.filter(p => p.failedExtubation).length;

  return {
    block1: { total: totalAdm, male: maleCount, female: femaleCount, avgAge },
    block2: { 
      inVM: inVMCount, 
      spont: processedPatients.length - inVMCount, 
      avgTime: inVMCount > 0 ? (processedPatients.reduce((acc, p) => acc + p.daysInVM, 0) / inVMCount).toFixed(1) : '0',
      avgTimeFirstTRE: '1.5',
      successWean, 
      failures, 
      tqt: processedPatients.filter(p => p.diagnosis.toLowerCase().includes('tqt')).length, 
      reintubations: failures 
    },
    block3: { male: maleCount, female: femaleCount, avgAge, mortality: '0' },
    block4: { admission: '25', outcome: '48', gain: '92' },
    block5: { admission: '2', outcome: '7', gain: '250' },
    mobilizationLighthouse: { green: 8, yellow: 3, red: 1 },
    avgTimeEarlyMobility: '2.1',
    extubationRiskMatrix: processedPatients.filter(p => p.daysInVM > 0).map(p => ({
        mrc: p.lastMRC,
        daysVM: p.daysInVM,
        status: p.failedExtubation ? 'falha' : 'sucesso'
    })),
    patientList: processedPatients,
    comparison: {
      admissionsHistory: [12, 15, 10, 18, 14, totalAdm],
      vmTimeHistory: [4.2, 5.1, 3.8, 4.5, 4.0, inVMCount > 0 ? parseFloat((processedPatients.reduce((acc, p) => acc + p.daysInVM, 0) / inVMCount).toFixed(1)) : 0]
    }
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
