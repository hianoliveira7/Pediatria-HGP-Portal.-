
import { Announcement, DashboardData, DutyShift, ClinicalMetrics, DocumentItem, UserTask } from '../types';
import { supabase } from '../lib/supabase';

// Helper para tratar retornos de erro do banco de forma amigável
const handleDbResponse = (data: any, error: any) => {
  if (error) {
    console.warn("Aviso do Banco de Dados:", error.message);
    return [];
  }
  return data || [];
};

export const fetchProfiles = async () => {
  const { data, error } = await supabase.from('profiles').select('*').order('full_name');
  const profiles = handleDbResponse(data, error);
  return profiles.map(p => ({
    ...p,
    is_approved: p.is_approved === true || p.role === 'admin',
    role: (p.role || 'user').toLowerCase(),
    email: p.email || 'E-mail não registrado'
  }));
};

export const fetchUserProfile = async (userId: string) => {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
  if (error) throw error;
  return data;
};

export const updateUserProfile = async (userId: string, updates: any) => {
  const { data, error } = await supabase.from('profiles').update(updates).eq('id', userId).select();
  if (error) throw error;
  return data;
};

export const sendUserTask = async (senderId: string, senderName: string, recipientId: string, message: string, patientName?: string) => {
  const payload: any = {
    sender_id: senderId,
    sender_name: senderName,
    recipient_id: recipientId,
    message: message,
    is_read: false
  };
  if (patientName?.trim()) payload.patient_name = patientName;

  const { data, error } = await supabase.from('user_tasks').insert([payload]);
  if (error && error.code === '42703') { // Coluna inexistente
    delete payload.patient_name;
    const { data: retryData, error: retryError } = await supabase.from('user_tasks').insert([payload]);
    if (retryError) throw retryError;
    return retryData;
  }
  if (error) throw error;
  return data;
};

export const fetchMyPendingTasks = async (userId: string): Promise<UserTask[]> => {
  const { data, error } = await supabase
    .from('user_tasks')
    .select('*')
    .eq('recipient_id', userId)
    .eq('is_read', false)
    .order('created_at', { ascending: false });
  return handleDbResponse(data, error);
};

export const markTaskAsRead = async (taskId: string) => {
  const { error } = await supabase.from('user_tasks').update({ is_read: true }).eq('id', taskId);
  if (error) throw error;
};

export const updateUserPassword = async (newPassword: string) => {
  const { data, error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) throw error;
  return data;
};

export const uploadUserAvatar = async (userId: string, file: File) => {
  const fileExt = file.name.split('.').pop();
  const fileName = `${userId}-${Math.random()}.${fileExt}`;
  const { error: uploadError } = await supabase.storage.from('avatars').upload(fileName, file);
  if (uploadError) throw uploadError;
  const { data } = supabase.storage.from('avatars').getPublicUrl(fileName);
  return data.publicUrl;
};

export const approveUser = async (userId: string) => {
  return await supabase.from('profiles').update({ is_approved: true }).eq('id', userId).select();
};

export const updateUserRole = async (userId: string, newRole: 'admin' | 'user') => {
  return await supabase.from('profiles').update({ role: newRole, is_approved: true }).eq('id', userId).select();
};

export const fetchGlobalRoster = async (monthYear: string): Promise<DutyShift[]> => {
  const { data, error } = await supabase.from('roster').select('*').eq('month_year', monthYear);
  return handleDbResponse(data, error).map(item => ({ id: item.id, date: item.date, period: item.period, staff: item.staff }));
};

export const saveGlobalRoster = async (monthYear: string, shifts: DutyShift[]) => {
  await supabase.from('roster').delete().eq('month_year', monthYear);
  const activeShifts = shifts.filter(s => s.staff && s.staff.length > 0);
  if (activeShifts.length === 0) return [];
  const payload = activeShifts.map(s => ({ month_year: monthYear, date: s.date, period: s.period, staff: s.staff }));
  const { data, error } = await supabase.from('roster').insert(payload).select();
  if (error) throw error;
  return data;
};

export const fetchAnnouncements = async (): Promise<Announcement[]> => {
  const { data, error } = await supabase.from('announcements').select('*').order('created_at', { ascending: false });
  return handleDbResponse(data, error).map(item => ({
    id: item.id, titulo: item.title, mensagem: item.message, prioridade: item.priority, ativo: item.active,
    data: new Date(item.created_at).toLocaleDateString('pt-BR')
  }));
};

export const createAnnouncement = async (title: string, message: string, priority: string) => {
  return await supabase.from('announcements').insert([{ title, message, priority, active: true }]);
};

export const deleteAnnouncement = async (id: number) => {
  return await supabase.from('announcements').delete().eq('id', id);
};

export const toggleAnnouncementStatus = async (id: number, currentStatus: boolean) => {
  return await supabase.from('announcements').update({ active: !currentStatus }).eq('id', id);
};

export const fetchDocuments = async (): Promise<DocumentItem[]> => {
  const { data, error } = await supabase.from('documents').select('*').order('created_at', { ascending: false });
  return handleDbResponse(data, error);
};

export const uploadDocument = async (file: File, category: 'protocolo' | 'estudo', folder: string) => {
  const fileName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.]/g, '_')}`;
  const { error: uploadError } = await supabase.storage.from('documents').upload(`${category}/${fileName}`, file);
  if (uploadError) throw uploadError;
  const { data: { publicUrl } } = supabase.storage.from('documents').getPublicUrl(`${category}/${fileName}`);
  return await supabase.from('documents').insert([{ title: file.name.replace('.pdf', ''), file_path: publicUrl, category, folder_name: folder || 'Geral' }]).select();
};

export const deleteDocument = async (id: string, filePath: string) => {
  const storagePath = filePath.split('/documents/').pop();
  if (storagePath) await supabase.storage.from('documents').remove([storagePath]);
  return await supabase.from('documents').delete().eq('id', id);
};

export const fetchRealAnalytics = async (month: number, year: number, timeframe: 'mes' | 'trimestre' | 'ano' = 'mes') => {
  const emptyResult = {
    timeframe,
    stats: { totalPatients: 0, avgVMTime: '0', avgTimeToFirstTre: 'N/A', accidentalExtubations: 0, totalTRENotDone: 0 },
    fimVmBreakdown: { 'Sucesso no Desmame': 0, 'Extubação Paliativa': 0, 'Óbito': 0, 'Traqueostomia': 0 },
    treNotDoneReasons: {},
    wardOutcomes: { 'A': { Alta: 0, Óbito: 0, Evasão: 0 }, 'B': { Alta: 0, Óbito: 0, Evasão: 0 } },
    functionalTrends: { improved: 0, stable: 0, worsened: 0, total: 0 },
    alerts: { prolongedVM: 0, motorRegression: 0, criticalPatients: 0 },
    patientList: [],
    comparison: { admissionsHistory: [0, 0, 0, 0, 0, 0], vmTimeHistory: [0, 0, 0, 0, 0, 0] }
  };

  try {
    const endDate = new Date(year, month + 1, 0, 23, 59, 59);
    const { data: admissions, error: admError } = await supabase.from('admissions').select('*');
    const { data: evolutions, error: evoError } = await supabase.from('evolutions').select('*').order('created_at', { ascending: true });
    
    if (admError || !admissions || admissions.length === 0) return emptyResult;
    const evos = evolutions || [];

    const activePatients = admissions.filter(adm => new Date(adm.created_at || Date.now()) <= endDate);
    if (activePatients.length === 0) return emptyResult;

    let treCount = 0, totalTreDays = 0, accidentalExt = 0, improved = 0, stable = 0, worsened = 0;
    const treReasons: any = {}, fimVm: any = { 'Sucesso no Desmame': 0, 'Extubação Paliativa': 0, 'Óbito': 0, 'Traqueostomia': 0 };
    const outcomes: any = { 'A': { Alta: 0, Óbito: 0, Evasão: 0 }, 'B': { Alta: 0, Óbito: 0, Evasão: 0 } };

    const patientList = activePatients.map(adm => {
      const pEvos = evos.filter(e => e.admission_id === adm.id);
      const daysVM = new Set(pEvos.filter(e => e.is_vm).map(e => (e.created_at || '').split('T')[0])).size;

      if (adm.is_vm && adm.data_intubacao) {
        const firstTre = pEvos.find(e => e.tre_elegivel);
        if (firstTre?.data_tre) {
          totalTreDays += (new Date(firstTre.data_tre).getTime() - new Date(adm.data_intubacao).getTime()) / (1000*60*60*24);
          treCount++;
        }
      }

      pEvos.forEach(e => {
        if (e.houve_aspiracao) accidentalExt++;
        if (e.tre_elegivel === false && e.motivo_nao_tre) treReasons[e.motivo_nao_tre] = (treReasons[e.motivo_nao_tre] || 0) + 1;
        if (e.fim_vm && e.motivo_fim_vm) fimVm[e.motivo_fim_vm] = (fimVm[e.motivo_fim_vm] || 0) + 1;
        if (e.desfecho_plantao && outcomes[adm.posto]?.[e.desfecho_plantao] !== undefined) outcomes[adm.posto][e.desfecho_plantao]++;
      });

      const lastEvo = pEvos[pEvos.length - 1];
      const initialMRC = Number(adm.mrc_score || 0), initialFSS = Number(adm.fss_score || 0);
      const finalMRC = lastEvo?.forca_muscular ?? initialMRC, finalFSS = lastEvo?.fss_score ?? initialFSS;
      if (finalMRC > initialMRC || finalFSS < initialFSS) improved++;
      else if (finalMRC < initialMRC || finalFSS > initialFSS) worsened++;
      else stable++;

      return {
        id: adm.id, name: adm.patient_name || 'Sem Nome', posto: adm.posto || '?', leito: adm.leito || '?',
        daysInVM: daysVM, lastMRC: finalMRC, lastFSS: finalFSS, admissionMRC: initialMRC, admissionFSS: initialFSS,
        alerts: { prolongedVM: daysVM > 7, criticalVM: daysVM > 14, motorRegression: finalMRC < initialMRC }
      };
    });

    return {
      ...emptyResult,
      stats: {
        totalPatients: patientList.length,
        avgVMTime: (patientList.reduce((acc, p) => acc + p.daysInVM, 0) / (patientList.filter(p => p.daysInVM > 0).length || 1)).toFixed(1),
        avgTimeToFirstTre: treCount > 0 ? (totalTreDays / treCount).toFixed(1) : 'N/A',
        accidentalExtubations: accidentalExt,
        totalTRENotDone: Object.values(treReasons).reduce((a: any, b: any) => a + b, 0)
      },
      fimVmBreakdown: fimVm, treNotDoneReasons: treReasons, wardOutcomes: outcomes,
      functionalTrends: { improved, stable, worsened, total: patientList.length },
      patientList,
      alerts: { prolongedVM: patientList.filter(p => p.alerts.prolongedVM).length, motorRegression: worsened, criticalPatients: patientList.filter(p => p.alerts.criticalVM).length }
    };
  } catch (e) { return emptyResult; }
};

export const fetchDashboardData = async () => null;

export const saveAdmission = async (data: any) => await supabase.from('admissions').insert([data]);

export const updateAdmission = async (id: string, updates: any) => await supabase.from('admissions').update(updates).eq('id', id);

export const fetchAdmissions = async (search?: string) => {
  let q = supabase.from('admissions').select('*').order('created_at', { ascending: false });
  if (search) q = q.ilike('patient_name', `%${search}%`);
  const { data, error } = await q;
  return handleDbResponse(data, error);
};

export const fetchAuditedAdmissions = async () => {
  const { data, error } = await supabase.from('admissions').select('*').order('created_at', { ascending: false });
  return handleDbResponse(data, error).map(adm => ({
    ...adm,
    missing_fields: [
      !adm.birth_date && 'DN', !adm.height_cm && 'Alt', !adm.diagnostico && 'HD',
      adm.fss_score == null && 'FSS', adm.mrc_score == null && 'MRC'
    ].filter(Boolean)
  }));
};

export const fetchActivePatientByBed = async (posto: string, leito: string) => {
  const { data, error } = await supabase.from('admissions').select('*').eq('posto', posto).eq('leito', leito).order('created_at', { ascending: false }).limit(1).maybeSingle();
  return data;
};

export const fetchStaffCatalog = async () => handleDbResponse((await supabase.from('staff_catalog').select('*').order('name')).data, null);
export const addStaffToCatalog = async (name: string, type: string) => await supabase.from('staff_catalog').insert([{ name, type }]);
export const removeStaffFromCatalog = async (id: number) => await supabase.from('staff_catalog').delete().eq('id', id);

export const fetchConducts = async () => handleDbResponse((await supabase.from('conducts').select('*').order('name')).data, null);
export const addConduct = async (name: string, type: string) => await supabase.from('conducts').insert([{ name, type }]);
export const deleteConduct = async (id: number) => await supabase.from('conducts').delete().eq('id', id);

export const fetchGoals = async () => handleDbResponse((await supabase.from('goals').select('*').order('name')).data, null);
export const addGoal = async (name: string, type: string) => await supabase.from('goals').insert([{ name, type }]);
export const deleteGoal = async (id: number) => await supabase.from('goals').delete().eq('id', id);

export const saveEvolution = async (data: any) => await supabase.from('evolutions').insert([data]);

export const fetchLastEvolution = async (admissionId: string) => {
  const { data, error } = await supabase.from('evolutions').select('*').eq('admission_id', admissionId).order('created_at', { ascending: false }).limit(1).maybeSingle();
  return data;
};

export const fetchSheetConfig = async () => handleDbResponse((await supabase.from('sheet_config').select('*').order('id')).data, null);
