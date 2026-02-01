
// Fix: Removed non-existent import DetailedPatientMetric from types.ts
import { Announcement, DashboardData, DutyShift, ClinicalMetrics, DocumentItem, UserTask } from '../types';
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

export const sendUserTask = async (senderId: string, senderName: string, recipientId: string, message: string, patientName?: string) => {
  // Payload base garantido
  const payload: any = {
    sender_id: senderId,
    sender_name: senderName,
    recipient_id: recipientId,
    message: message,
    is_read: false
  };

  // Tenta incluir o nome do paciente se fornecido
  if (patientName && patientName.trim() !== '') {
    payload.patient_name = patientName;
  }

  // Primeira tentativa: Envio completo
  const { data, error } = await supabase.from('user_tasks').insert([payload]);
  
  if (error) {
    // Caso o erro seja especificamente a falta da coluna 'patient_name' no banco do usuário
    if (error.message.includes('patient_name') || error.code === '42703') {
      const fallbackPayload = { ...payload };
      delete fallbackPayload.patient_name; // Remove o campo problemático
      
      const { data: retryData, error: retryError } = await supabase
        .from('user_tasks')
        .insert([fallbackPayload]);
        
      if (retryError) throw retryError;
      return retryData;
    }
    throw error;
  }
  
  return data;
};

export const fetchMyPendingTasks = async (userId: string): Promise<UserTask[]> => {
  const { data, error } = await supabase
    .from('user_tasks')
    .select('*')
    .eq('recipient_id', userId)
    .eq('is_read', false)
    .order('created_at', { ascending: false });
  if (error) return [];
  return data || [];
};

export const markTaskAsRead = async (taskId: string) => {
  const { error } = await supabase.from('user_tasks').update({ is_read: true }).eq('id', taskId);
  if (error) throw error;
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
  // 1. Remove absolutamente todos os registros existentes para este mês antes de salvar o novo estado
  const { error: deleteError } = await supabase
    .from('roster')
    .delete()
    .eq('month_year', monthYear);
    
  if (deleteError) throw deleteError;
  
  // 2. Filtra turnos que não possuem profissionais escalados (exclusão lógica no front vira remoção física no back)
  const activeShifts = shifts.filter(s => s.staff && s.staff.length > 0);
  
  // 3. Se após o filtro não houver turnos, encerramos aqui (o delete acima já limpou o banco)
  if (activeShifts.length === 0) return [];
  
  const payload = activeShifts.map(s => ({
    month_year: monthYear,
    date: s.date,
    period: s.period,
    staff: s.staff
  }));

  const { data, error: insertError } = await supabase.from('roster').insert(payload).select();
  if (insertError) throw insertError;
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

export const fetchRealAnalytics = async (month: number, year: number, timeframe: 'mes' | 'trimestre' | 'ano' = 'mes') => {
  let startDate: Date;
  const endDate = new Date(year, month + 1, 0, 23, 59, 59);

  if (timeframe === 'trimestre') {
    startDate = new Date(year, month - 2, 1);
  } else if (timeframe === 'ano') {
    startDate = new Date(year, 0, 1);
  } else {
    startDate = new Date(year, month, 1);
  }
  
  const { data: admissions, error: admError } = await supabase.from('admissions').select('*');
  if (admError) throw admError;

  const { data: evolutions, error: evoError } = await supabase.from('evolutions').select('*').order('created_at', { ascending: true });
  if (evoError) throw evoError;

  const activePatientsInRange = admissions.filter(adm => {
    const created = new Date(adm.created_at);
    return created <= endDate;
  });

  if (activePatientsInRange.length === 0) return null;

  let totalTimeToFirstTre = 0;
  let treCount = 0;
  let accidentalExtubations = 0;
  const treNotDoneReasons: Record<string, number> = {};
  const fimVmBreakdown: Record<string, number> = {
    'Sucesso no Desmame': 0,
    'Extubação Paliativa': 0,
    'Óbito': 0,
    'Traqueostomia': 0
  };
  const wardOutcomes: Record<string, any> = {
    'A': { Alta: 0, Óbito: 0, Evasão: 0 },
    'B': { Alta: 0, Óbito: 0, Evasão: 0 }
  };
  let improvedFunc = 0;
  let stableFunc = 0;
  let worsenedFunc = 0;

  const processedPatients = activePatientsInRange.map(adm => {
    const pEvos = evolutions.filter(e => e.admission_id === adm.id);
    const vmDates = new Set(pEvos.filter(e => e.is_vm).map(e => e.created_at.split('T')[0]));
    const daysInVM = vmDates.size;

    if (adm.is_vm && adm.data_intubacao) {
      const firstTreEvo = pEvos.find(e => e.tre_elegivel);
      if (firstTreEvo && firstTreEvo.data_tre) {
        const iotDate = new Date(adm.data_intubacao);
        const treDate = new Date(firstTreEvo.data_tre);
        const diffDays = Math.max(0, (treDate.getTime() - iotDate.getTime()) / (1000 * 60 * 60 * 24));
        totalTimeToFirstTre += diffDays;
        treCount++;
      }
    }

    pEvos.forEach(e => {
        if (e.houve_aspiracao) accidentalExtubations++;
        if (e.tre_elegivel === false && e.motivo_nao_tre) {
            treNotDoneReasons[e.motivo_nao_tre] = (treNotDoneReasons[e.motivo_nao_tre] || 0) + 1;
        }
        if (e.fim_vm && e.motivo_fim_vm) {
            fimVmBreakdown[e.motivo_fim_vm] = (fimVmBreakdown[e.motivo_fim_vm] || 0) + 1;
        }
        if (e.desfecho_plantao && e.desfecho_plantao !== 'CONTINUANTE' && e.desfecho_plantao !== 'Nenhum') {
            const posto = adm.posto || 'A';
            const desfecho = e.desfecho_plantao as 'Alta' | 'Óbito' | 'Evasão';
            if (wardOutcomes[posto] && wardOutcomes[posto][desfecho] !== undefined) {
                wardOutcomes[posto][desfecho]++;
            }
        }
    });

    const lastEvo = pEvos[pEvos.length - 1];
    const initialMRC = adm.mrc_score || 0;
    const finalMRC = lastEvo?.forca_muscular || initialMRC;
    const initialFSS = adm.fss_score || 0;
    const finalFSS = lastEvo?.fss_score || initialFSS;

    const mrcDiff = finalMRC - initialMRC;
    const fssDiff = initialFSS - finalFSS; 

    if (mrcDiff > 0 || fssDiff > 0) improvedFunc++;
    else if (mrcDiff < 0 || fssDiff < 0) worsenedFunc++;
    else stableFunc++;

    return {
      id: adm.id,
      name: adm.patient_name,
      posto: adm.posto,
      leito: adm.leito,
      type: new Date(adm.created_at) >= startDate ? 'admissao' : 'remanescente',
      age: adm.age,
      gender: adm.gender === 'M' ? 'Masc' : 'Fem',
      diagnosis: adm.diagnostico,
      daysInVM,
      admissionMRC: initialMRC,
      lastMRC: finalMRC,
      admissionFSS: initialFSS,
      lastFSS: finalFSS,
      failedExtubation: pEvos.some(e => e.falha_extubacao),
      alerts: {
        prolongedVM: daysInVM > 7,
        criticalVM: daysInVM > 14,
        motorRegression: finalMRC < initialMRC,
        functionalRegression: finalFSS > initialFSS
      }
    };
  });

  const totalAdm = processedPatients.filter(p => p.type === 'admissao').length;
  const inVMCount = processedPatients.filter(p => p.daysInVM > 0).length;

  return {
    timeframe,
    stats: {
        totalPatients: processedPatients.length,
        avgVMTime: inVMCount > 0 ? (processedPatients.reduce((acc, p) => acc + p.daysInVM, 0) / inVMCount).toFixed(1) : '0',
        avgTimeToFirstTre: treCount > 0 ? (totalTimeToFirstTre / treCount).toFixed(1) : 'N/A',
        accidentalExtubations,
        totalTRENotDone: Object.values(treNotDoneReasons).reduce((a, b) => a + b, 0)
    },
    fimVmBreakdown,
    treNotDoneReasons,
    wardOutcomes,
    functionalTrends: {
        improved: improvedFunc,
        stable: stableFunc,
        worsened: worsenedFunc,
        total: processedPatients.length
    },
    alerts: {
        prolongedVM: processedPatients.filter(p => p.alerts.prolongedVM).length,
        motorRegression: processedPatients.filter(p => p.alerts.motorRegression).length,
        criticalPatients: processedPatients.filter(p => p.alerts.criticalVM || p.failedExtubation).length
    },
    patientList: processedPatients,
    comparison: {
      admissionsHistory: [10, 12, 8, 14, 11, totalAdm],
      vmTimeHistory: [4.5, 4.0, 5.2, 4.1, 3.8, inVMCount > 0 ? parseFloat((processedPatients.reduce((acc, p) => acc + p.daysInVM, 0) / inVMCount).toFixed(1)) : 0]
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

export const fetchAuditedAdmissions = async () => {
    const { data, error } = await supabase
        .from('admissions')
        .select('*')
        .order('created_at', { ascending: false });
    
    if (error) throw error;

    // Verificar campos faltantes em todas as admissões
    const audited = data.map(adm => {
        const missing = [];
        if (!adm.birth_date) missing.push('Data Nasc.');
        if (!adm.height_cm) missing.push('Estatura');
        if (!adm.diagnostico) missing.push('Diagnóstico');
        if (adm.fss_score === null || adm.fss_score === undefined) missing.push('Score FSS');
        if (adm.mrc_score === null || adm.mrc_score === undefined) missing.push('Score MRC');
        if (adm.is_vm === null || adm.is_vm === undefined) missing.push('Status VM');
        
        return {
            ...adm,
            missing_fields: missing
        };
    });

    return audited;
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

export const fetchGoals = async () => {
  const { data, error } = await supabase.from('goals').select('*').order('name');
  return error ? [] : data;
};

export const addGoal = async (name: string, type: 'motora' | 'respiratoria') => {
  const { data, error } = await supabase.from('goals').insert([{ name, type }]).select();
  if (error) throw error;
  return data;
};

export const deleteGoal = async (id: number) => {
  const { error } = await supabase.from('goals').delete().eq('id', id);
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
