
import { Announcement, DashboardData, DutyShift, ClinicalMetrics } from '../types';
import { supabase } from '../lib/supabase';

// ... (Outras funções de profiles, roster e announcements)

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
  updates: { 
    full_name?: string; 
    phone?: string; 
    professional_register?: string; 
    avatar_url?: string;
    birth_date?: string;
    specialty?: string;
    emergency_contact?: string;
  }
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
  const totalAge = admissionsInMonth.reduce((acc, curr) => acc + (parseInt(curr.age.replace(/\D/g, '')) || 0), 0);
  const avgAge = admissionsInMonth.length > 0 ? (totalAge / admissionsInMonth.length).toFixed(1) : '0';
  
  let sumVmDays = 0, countVmPatients = 0, countSpontAdmission = 0, countVmAdmission = 0, sumTimeFirstTRE = 0, countFirstTRE = 0, sumTimeEarlyMob = 0, countEarlyMob = 0, mobGreen = 0, mobYellow = 0, mobRed = 0;
  const riskMatrixData: { mrc: number; daysVM: number; status: 'sucesso' | 'falha' }[] = [];
  
  const extubationFailures = evolutions.filter(e => e.falha_extubacao === true).length;
  const successWean = evolutions.filter(e => e.fim_vm === true && (e.motivo_fim_vm?.toLowerCase().includes('sucesso') || e.motivo_fim_vm?.toLowerCase().includes('alta'))).length;
  const tracheostomies = evolutions.filter(e => e.motivo_fim_vm === 'Traqueostomia' || e.outro_disp?.includes('TQT')).length;
  
  activePatients.forEach(adm => {
    if (adm.created_at >= startDate && adm.created_at <= endDate) { if (adm.is_vm) countVmAdmission++; else countSpontAdmission++; }
    const patientEvos = evolutions.filter(e => e.admission_id === adm.id);
    const admDate = new Date(adm.created_at);
    
    if (patientEvos.length > 0) {
      const lastEvo = patientEvos[patientEvos.length - 1];
      const ims = typeof lastEvo.ims_score === 'number' ? lastEvo.ims_score : parseInt(lastEvo.ims_score || '0');
      if (ims > 0) mobGreen++; else if (lastEvo.is_sedated || lastEvo.hemodinamica === 'INSTÁVEL') mobYellow++; else mobRed++;
    }
    
    const firstMobEvo = patientEvos.find(e => { const score = typeof e.ims_score === 'number' ? e.ims_score : parseInt(e.ims_score || '0'); return score > 0; });
    if (firstMobEvo) {
        const mobDate = new Date(firstMobEvo.created_at);
        const diffDaysMob = Math.ceil((mobDate.getTime() - admDate.getTime()) / (1000 * 60 * 60 * 24));
        if (diffDaysMob >= 0) { sumTimeEarlyMob += diffDaysMob; countEarlyMob++; }
    }
    
    if (adm.is_vm && adm.data_intubacao) {
      const intubationDate = new Date(adm.data_intubacao);
      const endVmEvent = patientEvos.find(e => e.fim_vm === true);
      let endDateCalc = endVmEvent ? new Date(endVmEvent.created_at) : (new Date() < lastDayOfMonth ? new Date() : lastDayOfMonth);
      const diffDaysVM = Math.ceil(Math.abs(endDateCalc.getTime() - intubationDate.getTime()) / (1000 * 60 * 60 * 24));
      if (diffDaysVM > 0) { sumVmDays += diffDaysVM; countVmPatients++; }
      if (endVmEvent) {
         const mrc = typeof endVmEvent.forca_muscular === 'number' ? endVmEvent.forca_muscular : parseInt(endVmEvent.forca_muscular || '0');
         if (mrc > 0) riskMatrixData.push({ mrc, daysVM: diffDaysVM, status: endVmEvent.falha_extubacao ? 'falha' : 'sucesso' });
      }
      const treEvents = patientEvos.filter(e => e.tre_elegivel === true);
      if (treEvents.length > 0) {
        const treDate = treEvents[0].data_tre ? new Date(treEvents[0].data_tre) : new Date(treEvents[0].created_at);
        const diffDaysTRE = Math.ceil((treDate.getTime() - intubationDate.getTime()) / (1000 * 60 * 60 * 24));
        if (diffDaysTRE >= 0) { sumTimeFirstTRE += diffDaysTRE; countFirstTRE++; }
      }
    }
  });
  
  let sumAdmMRC = 0, sumLastMRC = 0, countMRC = 0, sumAdmIMS = 0, sumLastIMS = 0, countIMS = 0;
  activePatients.forEach(adm => {
    const evos = evolutions.filter(e => e.admission_id === adm.id);
    if (evos.length > 0) {
      const last = evos[evos.length - 1];
      const admM = typeof adm.mrc_score === 'number' ? adm.mrc_score : parseFloat(adm.mrc_score || '0');
      const lastM = typeof last.forca_muscular === 'number' ? last.forca_muscular : parseFloat(last.forca_muscular || '0');
      if (!isNaN(admM) && !isNaN(lastM) && lastM > 0) { sumAdmMRC += admM; sumLastMRC += lastM; countMRC++; }
      const admI = typeof adm.ims_score === 'number' ? adm.ims_score : parseFloat(adm.ims_score || '0');
      const lastI = typeof last.ims_score === 'number' ? last.ims_score : parseFloat(last.ims_score || '0');
      if (!isNaN(admI) && !isNaN(lastI)) { sumAdmIMS += admI; sumLastIMS += lastI; countIMS++; }
    }
  });
  
  return {
    block1: { total: totalAdmissionsMonth, male, female, avgAge },
    block2: { inVM: countVmPatients, spont: countSpontAdmission, avgTime: countVmPatients > 0 ? (sumVmDays / countVmPatients).toFixed(1) : '0', avgTimeFirstTRE: countFirstTRE > 0 ? (sumTimeFirstTRE / countFirstTRE).toFixed(1) : '0', successWean, failures: extubationFailures, tqt: tracheostomies, reintubations: extubationFailures },
    block3: { male: activePatients.filter(a => a.is_vm && a.gender === 'M').length, female: activePatients.filter(a => a.is_vm && a.gender === 'F').length, avgAge: activePatients.filter(a => a.is_vm).length > 0 ? (activePatients.filter(a => a.is_vm).reduce((acc, curr) => acc + (parseInt(curr.age.replace(/\D/g, '')) || 0), 0) / activePatients.filter(a => a.is_vm).length).toFixed(1) : '0', mortality: countVmPatients > 0 ? ((evolutions.filter(e => e.is_vm === true && e.desfecho_plantao === 'Óbito').length / countVmPatients) * 100).toFixed(1) : '0' },
    block4: { admission: countMRC > 0 ? (sumAdmMRC / countMRC).toFixed(1) : '0', outcome: countMRC > 0 ? (sumLastMRC / countMRC).toFixed(1) : '0', gain: countMRC > 0 && sumAdmMRC > 0 ? (((sumLastMRC - sumAdmMRC) / sumAdmMRC) * 100).toFixed(1) : '0' },
    block5: { admission: countIMS > 0 ? (sumAdmIMS / countIMS).toFixed(1) : '0', outcome: countIMS > 0 ? (sumLastIMS / countIMS).toFixed(1) : '0', gain: countIMS > 0 && sumAdmIMS > 0 ? (((sumLastIMS - sumAdmIMS) / sumAdmIMS) * 100).toFixed(1) : '0' },
    mobilizationLighthouse: { green: mobGreen, yellow: mobYellow, red: mobRed },
    avgTimeEarlyMobility: countEarlyMob > 0 ? (sumTimeEarlyMob / countEarlyMob).toFixed(1) : '0',
    extubationRiskMatrix: riskMatrixData
  };
};

export const fetchDashboardData = async (): Promise<DashboardData | null> => {
  try {
    const { data, error } = await supabase.from('unit_stats').select('*').single();
    if (error) throw error;
    return { activePatients: data.active_patients, occupancyRate: data.occupancy_rate, extubations: { total: data.total_extubations, success: data.success_extubations, fail: data.fail_extubations }, avgAge: data.avg_age, mvTime: [5, 8, 12], admissions: [12, 15, 10], userStats: { total: 24, activeToday: 6, byRole: [], recentActivity: [] }, clinical: {} as any, inventory: [], roster: [], protocols: [], mobilizationLighthouse: { green: 5, yellow: 2, red: 1 }, avgTimeEarlyMobility: '2.5', extubationRiskMatrix: [] };
  } catch (error) { return null; }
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
  const cleanInt = (val: any) => {
    if (val === null || val === undefined || val === '') return null;
    const parsed = parseInt(val);
    return isNaN(parsed) ? null : parsed;
  };

  const cleanText = (val: any) => (val && typeof val === 'string' && val.trim() !== '') ? val.trim() : null;

  const processedData = {
      admission_id: evolutionData.admission_id,
      posto: evolutionData.posto,
      turno: evolutionData.turno,
      medico: cleanText(evolutionData.medico),
      enfermeiro: cleanText(evolutionData.enfermeiro),
      is_sedated: !!evolutionData.is_sedated,
      rass: cleanText(evolutionData.rass),
      glasgow: cleanInt(evolutionData.glasgow),
      nivel_independencia: cleanText(evolutionData.nivel_independencia),
      ritmo_cardiaco: cleanText(evolutionData.ritmo_cardiaco),
      hemodinamica: cleanText(evolutionData.hemodinamica),
      dvas: cleanText(evolutionData.dvas),
      is_vm: !!evolutionData.is_vm,
      modo_vm: cleanText(evolutionData.modo_vm),
      parametros_vm: cleanText(evolutionData.parametros_vm),
      outro_disp: cleanText(evolutionData.outro_disp),
      marcadores_resp: cleanText(evolutionData.marcadores_resp),
      padrao_resp: cleanText(evolutionData.padrao_resp),
      spo2: cleanText(evolutionData.spo2),
      esforco_resp: cleanText(evolutionData.esforco_resp),
      ausculta_pulmonar: cleanText(evolutionData.ausculta_pulmonar),
      exames_imagem: cleanText(evolutionData.exames_imagem),
      raio_x: cleanText(evolutionData.raio_x),
      ims_score: cleanInt(evolutionData.ims_score),
      forca_muscular: cleanInt(evolutionData.forca_muscular),
      metas_motoras: Array.isArray(evolutionData.metas_motoras) ? evolutionData.metas_motoras : [],
      metas_resp: Array.isArray(evolutionData.metas_resp) ? evolutionData.metas_resp : [],
      obs_manha: cleanText(evolutionData.obs_manha),
      obs_tarde: cleanText(evolutionData.obs_tarde),
      obs_noite: cleanText(evolutionData.obs_noite),
      tre_elegivel: evolutionData.tre_elegivel === true,
      data_tre: cleanText(evolutionData.data_tre),
      motivo_nao_tre: cleanText(evolutionData.motivo_nao_tre),
      fim_vm: evolutionData.fim_vm === true,
      motivo_fim_vm: cleanText(evolutionData.motivo_fim_vm),
      falha_extubacao: evolutionData.falha_extubacao === true,
      data_falha_ext: cleanText(evolutionData.data_falha_ext),
      motivo_falha_ext: cleanText(evolutionData.motivo_falha_ext),
      houve_aspiracao: evolutionData.houve_aspiracao === true,
      data_aspiracao: cleanText(evolutionData.data_aspiracao),
      desfecho_plantao: cleanText(evolutionData.desfecho_plantao),
      data_desfecho: cleanText(evolutionData.data_desfecho),
      condutas_motoras: Array.isArray(evolutionData.condutas_motoras) ? evolutionData.condutas_motoras : [],
      condutas_resp: Array.isArray(evolutionData.condutas_resp) ? evolutionData.condutas_resp : [],
      created_at: evolutionData.created_at || new Date().toISOString()
  };
  
  const { data, error } = await supabase.from('evolutions').insert([processedData]);
  if (error) {
    console.error("Database Insert Error:", error);
    throw error;
  }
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
