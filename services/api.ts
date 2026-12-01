
import { Announcement, DutyShift, DocumentItem, UserTask, UserProfile, AnalyticsData, DashboardData, PasswordResetRequest, PrivateMessage } from '../types';
import { supabase } from '../lib/supabase';
import { format, parseISO, startOfMonth, endOfMonth, eachDayOfInterval, isWithinInterval, differenceInDays, addDays, subDays, startOfDay, endOfDay, max, min, isSameDay } from 'date-fns';

const calculateDiff = (current: number, previous: number) => {
  if (previous === 0) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 100);
};

export const fetchProfiles = async (): Promise<UserProfile[]> => {
  const { data, error } = await supabase.from('profiles').select('*').order('full_name');
  if (error) throw error;
  return (data || []).map((p: any): UserProfile => ({
    id: p.id,
    email: p.email || 'E-mail não registrado',
    full_name: p.full_name,
    role: (p.role || 'user').toLowerCase() as 'admin' | 'user',
    is_approved: p.is_approved === true || p.role === 'admin',
    avatar_url: p.avatar_url,
    phone: p.phone,
    professional_register: p.professional_register,
    birth_date: p.birth_date,
    specialty: p.specialty,
    emergency_contact: p.emergency_contact,
    created_at: p.created_at,
    status: p.status,
    status_updated_at: p.status_updated_at
  }));
};

export const fetchUserProfile = async (userId: string) => {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).single();
  if (error) throw error;
  return data;
};

export const updateUserProfile = async (userId: string, updates: Partial<UserProfile>) => {
  const { data, error } = await supabase.from('profiles').update(updates).eq('id', userId).select();
  if (error) throw error;
  return data;
};

export const updateUserStatus = async (userId: string, status: string) => {
  const { data, error } = await supabase
    .from('profiles')
    .update({ status, status_updated_at: new Date().toISOString() })
    .eq('id', userId)
    .select();
  if (error) throw error;
  return data;
};

export const sendUserTask = async (senderId: string, senderName: string, recipientId: string, message: string, patientName?: string, senderRole: string = 'user') => {
  const payload: any = { 
    sender_id: senderId, 
    sender_name: senderName,
    sender_role: senderRole,
    recipient_id: recipientId, 
    message: message, 
    is_read: false 
  };
  
  if (patientName && patientName.trim() !== '') {
    payload.patient_name = patientName;
  }

  const { data, error } = await supabase.from('user_tasks').insert([payload]).select();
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
    
  if (error) return [];
  return (data || []) as UserTask[];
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
  const fileName = `${userId}-${Date.now()}.${fileExt}`;
  const { error: uploadError } = await supabase.storage.from('avatars').upload(fileName, file, { cacheControl: '3600', upsert: true, contentType: file.type });
  if (uploadError) throw uploadError;
  const { data } = supabase.storage.from('avatars').getPublicUrl(fileName);
  return data.publicUrl;
};

export const approveUser = async (userId: string) => {
  const { data, error } = await supabase.from('profiles').update({ is_approved: true }).eq('id', userId).select();
  if (error) throw error;
  return data;
};

export const rejectUser = async (userId: string) => {
  const { error } = await supabase.from('profiles').delete().eq('id', userId);
  if (error) throw error;
};

export const deleteUser = async (userId: string) => {
  // 1. Unlink clinical records and tasks to avoid foreign key violations.
  // We use separate try/catch blocks for each update so that if a table lacks a specific column
  // (such as 'created_by' in evolutions or announcements), it won't crash the entire deletion flow.
  try {
    await supabase.from('admissions').update({ created_by: null }).eq('created_by', userId);
  } catch (e) {
    console.warn("Could not nullify admissions.created_by:", e);
  }

  try {
    await supabase.from('user_tasks').update({ sender_id: null }).eq('sender_id', userId);
  } catch (e) {
    console.warn("Could not nullify user_tasks.sender_id:", e);
  }

  try {
    await supabase.from('user_tasks').update({ recipient_id: null }).eq('recipient_id', userId);
  } catch (e) {
    console.warn("Could not nullify user_tasks.recipient_id:", e);
  }

  // Clear or dissociate chat and private messages to satisfy possible foreign keys
  try {
    await supabase.from('chat_messages').delete().eq('sender_id', userId);
  } catch (e) {
    console.warn("Could not clear chat_messages:", e);
  }

  try {
    await supabase.from('private_messages').delete().eq('sender_id', userId);
  } catch (e) {
    console.warn("Could not clear private_messages (sender):", e);
  }

  try {
    await supabase.from('private_messages').delete().eq('recipient_id', userId);
  } catch (e) {
    console.warn("Could not clear private_messages (recipient):", e);
  }

  // 2. Finally delete the profile
  const { error } = await supabase.from('profiles').delete().eq('id', userId);
  if (error) throw error;
};

export const updateUserRole = async (userId: string, newRole: 'admin' | 'user') => {
  const { data, error } = await supabase.from('profiles').update({ role: newRole, is_approved: true }).eq('id', userId).select();
  if (error) throw error;
  return data;
};

export const fetchGlobalRoster = async (monthYear: string): Promise<DutyShift[]> => {
  const { data, error } = await supabase.from('roster').select('*').eq('month_year', monthYear);
  if (error) return [];
  
  const resultShifts: DutyShift[] = [];
  
  (data || []).forEach((row: any) => {
    if (row.period === 'Dia') {
      const manhaStaff = (row.staff || [])
        .filter((name: string) => name.startsWith('M|'))
        .map((name: string) => name.substring(2));
      const tardeStaff = (row.staff || [])
        .filter((name: string) => name.startsWith('T|'))
        .map((name: string) => name.substring(2));
        
      const unPrefixed = (row.staff || [])
        .filter((name: string) => !name.startsWith('M|') && !name.startsWith('T|') && !name.startsWith('N|'));
      manhaStaff.push(...unPrefixed);

      resultShifts.push({
        id: `${row.id}|M`,
        date: row.date,
        period: 'Manhã',
        staff: manhaStaff
      });
      resultShifts.push({
        id: `${row.id}|T`,
        date: row.date,
        period: 'Tarde',
        staff: tardeStaff
      });
    } else {
      const noiteStaff = (row.staff || [])
        .map((name: string) => name.startsWith('N|') ? name.substring(2) : name);
      
      resultShifts.push({
        id: `${row.id}|N`,
        date: row.date,
        period: 'Noite',
        staff: noiteStaff
      });
    }
  });

  return resultShifts;
};

export const saveGlobalRoster = async (monthYear: string, shifts: DutyShift[]) => {
  console.log(`Salvando escala para ${monthYear}. Total de turnos recebidos: ${shifts.length}`);
  
  try {
    const { error: deleteError } = await supabase.from('roster').delete().eq('month_year', monthYear);
    if (deleteError) {
      console.error("Erro ao deletar escala antiga:", deleteError);
      throw deleteError;
    }

    const groupedShifts: Record<string, { Dia: string[], Noite: string[] }> = {};
    
    shifts.forEach(s => {
      if (!s.staff || s.staff.length === 0) return;
      
      if (!groupedShifts[s.date]) {
        groupedShifts[s.date] = { Dia: [], Noite: [] };
      }
      
      if (s.period === 'Manhã') {
        s.staff.forEach(name => {
          const prefName = `M|${name}`;
          if (!groupedShifts[s.date].Dia.includes(prefName)) {
            groupedShifts[s.date].Dia.push(prefName);
          }
        });
      } else if (s.period === 'Tarde') {
        s.staff.forEach(name => {
          const prefName = `T|${name}`;
          if (!groupedShifts[s.date].Dia.includes(prefName)) {
            groupedShifts[s.date].Dia.push(prefName);
          }
        });
      } else if (s.period === 'Noite') {
        s.staff.forEach(name => {
          const prefName = `N|${name}`;
          if (!groupedShifts[s.date].Noite.includes(prefName)) {
            groupedShifts[s.date].Noite.push(prefName);
          }
        });
      }
    });

    const payload: any[] = [];
    Object.entries(groupedShifts).forEach(([date, bins]) => {
      if (bins.Dia.length > 0) {
        payload.push({
          month_year: monthYear,
          date,
          period: 'Dia',
          staff: bins.Dia
        });
      }
      if (bins.Noite.length > 0) {
        payload.push({
          month_year: monthYear,
          date,
          period: 'Noite',
          staff: bins.Noite
        });
      }
    });

    if (payload.length === 0) {
      console.log("Nenhum turno com profissionais para salvar.");
      return [];
    }

    console.log(`Enviando payload de ${payload.length} turnos para o Supabase...`);

    const { error: insertError } = await supabase.from('roster').insert(payload);
    
    if (insertError) {
      console.error("Erro ao inserir novos turnos:", insertError);
      throw insertError;
    }

    console.log("Escala salva com sucesso!");
    return await fetchGlobalRoster(monthYear);
  } catch (err) {
    console.error("Erro fatal em saveGlobalRoster:", err);
    throw err;
  }
};

export const updateRosterShift = async (id: string, staff: string[]) => {
  if (id && id.includes('|')) {
    const parts = id.split('|');
    const realId = parts[0];
    const periodFlag = parts[1];
    
    const { data: row, error: fetchErr } = await supabase
      .from('roster')
      .select('*')
      .eq('id', realId)
      .single();
      
    if (fetchErr) {
      console.error("Erro ao carregar turno para atualizar:", fetchErr);
      throw fetchErr;
    }
    
    if (row) {
      const existingStaff: string[] = row.staff || [];
      const cleanStaff = existingStaff.filter(name => {
        if (periodFlag === 'M') return !name.startsWith('M|');
        if (periodFlag === 'T') return !name.startsWith('T|');
        if (periodFlag === 'N') return !name.startsWith('N|');
        return true;
      });
      
      const updatedPrefixed = staff.map(name => `${periodFlag}|${name}`);
      const mergedStaff = [...cleanStaff, ...updatedPrefixed];
      
      const { data, error: updateErr } = await supabase
        .from('roster')
        .update({ staff: mergedStaff })
        .eq('id', realId)
        .select();
        
      if (updateErr) {
        console.error("Erro ao salvar turno consolidado:", updateErr);
        throw updateErr;
      }
      return data;
    }
  }

  const { data, error } = await supabase
    .from('roster')
    .update({ staff })
    .eq('id', id)
    .select();
  if (error) {
    console.error("Erro ao atualizar turno da escala:", error);
    throw error;
  }
  return data;
};

export const notifyAdminsAboutSwap = async (senderName: string, message: string) => {
  try {
    const { data: profiles, error } = await supabase
      .from('profiles')
      .select('id, role')
      .eq('role', 'admin');
    
    if (error) {
      console.error("Erro ao carregar administradores para enviar notificação:", error);
      return;
    }
    
    if (profiles && profiles.length > 0) {
      const inserts = profiles.map(admin => ({
        sender_id: null,
        sender_name: senderName,
        sender_role: 'system',
        recipient_id: admin.id,
        message: `🔄 [ESCALA] ${message}`,
        is_read: false
      }));
      
      const { error: insertError } = await supabase.from('user_tasks').insert(inserts);
      if (insertError) {
        console.error("Erro ao registrar tarefas/notificações de troca de escala:", insertError);
      }
    }
  } catch (err) {
    console.error("Erro fatal ao notificar admins:", err);
  }
};

export const fetchScaleLogsForAdmin = async (adminId: string): Promise<any[]> => {
  try {
    const { data, error } = await supabase
      .from('user_tasks')
      .select('*')
      .eq('recipient_id', adminId)
      .like('message', '🔄 [ESCALA]%')
      .order('created_at', { ascending: false });
    
    if (error) {
      console.error("Erro ao carregar avisos de escala:", error);
      return [];
    }
    return data || [];
  } catch (err) {
    console.error("Erro fatal ao carregar avisos de escala:", err);
    return [];
  }
};

export const fetchAnnouncements = async (): Promise<Announcement[]> => {
  const { data, error } = await supabase.from('announcements').select('*').order('created_at', { ascending: false });
  if (error) return [];
  return (data || []).map((item: any): Announcement => ({ id: item.id, titulo: item.title || item.titulo, mensagem: item.message || item.mensagem, prioridade: item.priority || item.prioridade, ativo: item.active ?? item.ativo ?? true, data: item.created_at ? new Date(item.created_at).toLocaleDateString('pt-BR') : 'Sem data' }));
};

export const createAnnouncement = async (title: string, message: string, priority: string) => {
  const { data, error } = await supabase.from('announcements').insert([{ title, message, priority, active: true }]).select();
  if (error) throw error;
  return data;
};

export const deleteAnnouncement = async (id: number) => {
  await supabase.from('announcements').delete().eq('id', id);
};

export const toggleAnnouncementStatus = async (id: number, currentStatus: boolean) => {
  await supabase.from('announcements').update({ active: !currentStatus }).eq('id', id);
};

export const fetchDocuments = async (): Promise<DocumentItem[]> => {
  const { data, error } = await supabase.from('documents').select('*').order('created_at', { ascending: false });
  if (error) return [];
  return (data || []) as DocumentItem[];
};

export const uploadDocument = async (file: File, category: 'protocolo' | 'estudo', folder: string) => {
  const fileName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.]/g, '_')}`;
  const filePath = `${category}/${fileName}`;
  await supabase.storage.from('documents').upload(filePath, file);
  const { data: { publicUrl } } = supabase.storage.from('documents').getPublicUrl(filePath);
  const { data, error } = await supabase.from('documents').insert([{ title: file.name.replace('.pdf', ''), file_path: publicUrl, category, folder_name: folder || 'Geral' }]).select();
  if (error) throw error;
  return data;
};

export const deleteDocument = async (id: string, filePath: string) => {
  const pathParts = filePath.split('/documents/');
  const storagePath = pathParts[pathParts.length - 1];
  if (storagePath) await supabase.storage.from('documents').remove([storagePath]);
  await supabase.from('documents').delete().eq('id', id);
};

import { calculatePatientDays, aggregateMonthlyMetrics } from './clinicalCalculations';

// Helper to fix inconsistencies in the background to avoid blocking the dashboard
const correctInconsistencies = async (admissionsToFix: any[], allDesfechos: any[], bedMap: Map<string, any>) => {
  if (admissionsToFix.length === 0) return;
  
  console.log(`Background: Correcting ${admissionsToFix.length} inconsistencies...`);
  for (const adm of admissionsToFix) {
    const newerAdm = bedMap.get(`${adm.posto}-${adm.leito}`);
    const desfechoEvo = allDesfechos?.find(d => d.admission_id === adm.id);
    const fixDate = adm.outcome_date || (desfechoEvo ? desfechoEvo.created_at : (newerAdm ? newerAdm.created_at : new Date().toISOString()));
    
    try {
      await supabase.from('admissions').update({
        is_active: false,
        outcome_date: fixDate,
        is_vm: false
      }).eq('id', adm.id);

      if (!desfechoEvo && !adm.outcome_date) {
        await saveEvolution({
          admission_id: adm.id,
          posto: adm.posto,
          turno: 'Extraordinário',
          desfecho_plantao: 'Alta',
          created_at: fixDate,
          medico: 'SISTEMA',
          enfermeiro: 'SISTEMA (Correção)',
          is_vm: false,
          modo_vm: null,
          nivel_independencia: 'N/I',
          ritmo_cardiaco: 'N/I',
          hemodinamica: 'N/I',
          padrao_resp: 'N/I',
          esforco_resp: 'N/I',
          ims_score: 0,
          forca_muscular: 0,
          fss_score: 0,
          is_sedated: false,
          tipo_via_aerea: null,
          outro_disp: 'Ar Ambiente',
          tqt_ar_ambiente: false,
          metas_motoras: [],
          metas_resp: [],
          condutas_motoras: [],
          condutas_resp: []
        });
      }
    } catch (e) {
      console.error("Background correction error:", e);
    }
  }
};

export const fetchRealAnalytics = async (month: number, year: number, posto?: string): Promise<any | null> => {
  const startDate = new Date(year, month, 1);
  const endDate = new Date(year, month + 1, 0, 23, 59, 59);
  
  const startDateIso = startDate.toISOString();
  const endDateIso = endDate.toISOString();

  // Função auxiliar para buscar todos os registros paginando
  const fetchAll = async (queryBuilder: any) => {
    let allData: any[] = [];
    let from = 0;
    const step = 1000;
    while (true) {
      const { data, error } = await queryBuilder.range(from, from + step - 1);
      if (error || !data) break;
      allData = allData.concat(data);
      if (data.length < step) break;
      from += step;
    }
    return allData;
  };
  
  const startDateStr = startDate.toISOString().split('T')[0];
  let admQuery = supabase.from('admissions')
    .select('*')
    .lte('created_at', endDateIso)
    .or(`outcome_date.is.null,outcome_date.gte.${startDateStr}`)
    .order('created_at', { ascending: false });

  const admissions = await fetchAll(admQuery);
  if (!admissions) return null;

  let evolutions: any[] = [];
  if (admissions.length > 0) {
    const batchSize = 100;
    const batchPromises = [];
    for (let i = 0; i < admissions.length; i += batchSize) {
      const batchIds = admissions.slice(i, i + batchSize).map(a => a.id);
      const batchQuery = supabase
        .from('evolutions')
        .select('*')
        .in('admission_id', batchIds)
        .lte('created_at', endDateIso)
        .order('created_at', { ascending: true });
      
      batchPromises.push(fetchAll(batchQuery));
    }
    const results = await Promise.all(batchPromises);
    results.forEach(batchData => {
      evolutions = evolutions.concat(batchData);
    });
  }

  const periodEvos = evolutions.filter(e => {
    const d = new Date(e.created_at);
    return d >= startDate && d <= endDate;
  });

  // --- INÍCIO DA CORREÇÃO DE INCONSISTÊNCIAS DE LEITOS DUPLICADOS E STATUS ---
  const allDesfechosRaw = evolutions.filter(e => 
    e.desfecho_plantao && 
    !['CONTINUANTE', 'Nenhum', 'Em Unidade'].includes(e.desfecho_plantao.trim())
  ).map(e => ({
    admission_id: e.admission_id,
    desfecho_plantao: e.desfecho_plantao,
    created_at: e.created_at,
    posto: e.posto
  }));

  const normalizeDesfecho = (d: string) => {
    if (!d) return d;
    const val = d.trim().toUpperCase();
    if (val === 'OBITO' || val === 'ÓBITO') return 'Óbito';
    if (val === 'ALTA') return 'Alta';
    if (val === 'TRANSFERÊNCIA' || val === 'TRANSFERENCIA') return 'Transferência';
    return d.trim();
  };

  const allDesfechos = (allDesfechosRaw || []).map(d => ({
    ...d,
    desfecho_plantao: normalizeDesfecho(d.desfecho_plantao)
  }));

  const admissionsToFix: any[] = [];
  const activeAdmissions = admissions.filter(a => a.is_active);
  const bedMap = new Map<string, any>();

  // 1. Identificar inconsistências em pacientes ATIVOS
  // Ordena por data de admissão decrescente (mais recente primeiro)
  const sortedActive = [...activeAdmissions].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  sortedActive.forEach(adm => {
    const desfechoEvo = allDesfechos?.find(d => d.admission_id === adm.id);
    
    // Se tem evolução de desfecho mas continua ativo no banco, precisa corrigir
    if (desfechoEvo) {
      adm.outcome_date = adm.outcome_date || desfechoEvo.created_at;
      admissionsToFix.push(adm);
      return; // Já vai ser inativado, não ocupa o leito
    }

    // Se tem data de desfecho mas continua ativo, precisa corrigir
    if (adm.outcome_date) {
      admissionsToFix.push(adm);
      return; // Já vai ser inativado, não ocupa o leito
    }

    // Verifica duplicação de leito
    const bedKey = `${adm.posto}-${adm.leito}`;
    if (!bedMap.has(bedKey)) {
      bedMap.set(bedKey, adm); // Mantém o mais recente
    } else {
      admissionsToFix.push(adm); // Marca os mais antigos para correção
    }
  });

  // 2. Identificar inconsistências em pacientes INATIVOS (sem data de desfecho)
  admissions.filter(a => !a.is_active && !a.outcome_date).forEach(adm => {
    const desfechoEvo = allDesfechos?.find(d => d.admission_id === adm.id);
    adm.outcome_date = desfechoEvo ? desfechoEvo.created_at : adm.created_at;
    admissionsToFix.push(adm);
  });

  // Se houver inconsistências, corrige no banco de dados (background)
  if (admissionsToFix.length > 0) {
    correctInconsistencies(admissionsToFix, allDesfechos, bedMap);
    
    // Atualiza localmente para o dashboard refletir imediatamente
    admissionsToFix.forEach(adm => {
      const newerAdm = bedMap.get(`${adm.posto}-${adm.leito}`);
      const desfechoEvo = allDesfechos?.find(d => d.admission_id === adm.id);
      const fixDate = adm.outcome_date || (desfechoEvo ? desfechoEvo.created_at : (newerAdm ? newerAdm.created_at : new Date().toISOString()));
      
      adm.is_active = false;
      adm.outcome_date = fixDate;
      adm.is_vm = false;
    });
  }
  // --- FIM DA CORREÇÃO ---

  // Mapeia desfechos para as admissões (agora as inconsistências já estão corrigidas localmente)
  // Sincroniza a data de desfecho da admissão com a da evolução mais recente para garantir consistência no censo
  const admissionsWithCorrectStatus = admissions.map(adm => {
    const desfechoEvo = allDesfechos?.find(d => d.admission_id === adm.id);
    if (desfechoEvo) {
      // Se existe uma evolução de desfecho, ela é a fonte da verdade para a data e status
      return { ...adm, outcome_date: desfechoEvo.created_at, is_active: false, desfecho_plantao: desfechoEvo.desfecho_plantao };
    }
    return adm;
  });



  // 1. Processar Desfechos (Evoluções + Admissões Diretas)
  const generalOutcomes: Record<string, number> = {};
  const patientsWithOutcomeInPeriod = new Set();
  const officialOutcomeEvoMap = new Map<string, any>(); // admission_id -> evolution

  admissionsWithCorrectStatus.forEach(a => {
    if (!a.is_active && a.outcome_date) {
      const oDate = new Date(a.outcome_date);
      if (oDate >= startDate && oDate <= endDate) {
        const desfecho = a.desfecho_plantao || 'Alta';
        if (!patientsWithOutcomeInPeriod.has(a.id)) {
          generalOutcomes[desfecho] = (generalOutcomes[desfecho] || 0) + 1;
          patientsWithOutcomeInPeriod.add(a.id);
          
          const evo = {
            id: `outcome-${a.id}`,
            admission_id: a.id,
            created_at: a.outcome_date,
            desfecho_plantao: desfecho,
            posto: a.posto,
            turno: 'Extraordinário'
          } as any;
          
          officialOutcomeEvoMap.set(a.id, evo);
          
          // Se não existir em periodEvos, adicionamos para que o censo diário também conte
          if (!periodEvos.some(e => e.admission_id === a.id && e.desfecho_plantao)) {
            periodEvos.push(evo);
          }
        }
      }
    }
  });

  // 2. Indicadores Respiratórios e Detalhamento
  // Função auxiliar para garantir apenas 1 evento por paciente por dia
  const getUniqueEventsPerDay = (evos: any[], condition: (e: any) => boolean) => {
    const uniqueMap = new Map<string, any>();
    evos.filter(condition).forEach(e => {
      const d = new Date(e.created_at);
      const dateStr = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
      
      // Normaliza o posto para evitar duplicidade por erro de digitação (espaços, caixa alta/baixa)
      let currentPosto = (e.posto || '').toString().trim().toUpperCase();
      if (!currentPosto) {
        const adm = admissionsWithCorrectStatus.find(a => a.id === e.admission_id);
        currentPosto = (adm?.posto || 'SEM-POSTO').toString().trim().toUpperCase();
      }

      // A chave de unicidade agora é Paciente + Dia + Posto. 
      // Isso garante que eventos no mesmo dia em postos diferentes não sejam perdidos,
      // alinhando a soma dos filtros por posto com o total global.
      const key = `${e.admission_id}-${dateStr}-${currentPosto}`;
      if (!uniqueMap.has(key)) {
        // Guardamos o posto atribuído dentro do próprio objeto para uso posterior
        uniqueMap.set(key, { ...e, assignedPosto: currentPosto });
      } else {
        // Se já existe um evento no mesmo dia, mas o atual tem um motivo e o anterior não, atualizamos o motivo
        const existing = uniqueMap.get(key);
        if (!existing.motivo_nova_intubacao && e.motivo_nova_intubacao) {
          existing.motivo_nova_intubacao = e.motivo_nova_intubacao;
        }
        if (!existing.motivo_reintubacao && e.motivo_reintubacao) {
          existing.motivo_reintubacao = e.motivo_reintubacao;
        }
        if (!existing.motivo_fim_vm && e.motivo_fim_vm) {
          existing.motivo_fim_vm = e.motivo_fim_vm;
        }
        if (!existing.motivo_falha_ext && e.motivo_falha_ext) {
          existing.motivo_falha_ext = e.motivo_falha_ext;
        }
      }
    });
    return Array.from(uniqueMap.values());
  };

  const intubationsEvos = getUniqueEventsPerDay(periodEvos, e => e.nova_intubacao);
  const patientsIntubated = new Set(intubationsEvos.map(e => e.admission_id)).size;
  const intubationMotives: Record<string, number> = {};
  intubationsEvos.forEach(e => {
    const motive = e.motivo_nova_intubacao || 'Outros / Não Especificado';
    intubationMotives[motive] = (intubationMotives[motive] || 0) + 1;
  });

  const extubationsEvos = getUniqueEventsPerDay(periodEvos, e => e.fim_vm && e.motivo_fim_vm !== 'Óbito');
  const patientsExtubated = new Set(extubationsEvos.map(e => e.admission_id)).size;
  const extubationsBreakdown: Record<string, number> = {
    'Extubação': 0,
    'Extubação a critério médico': 0,
    'Fim de desmame ventilatório': 0,
    'Extubação acidental': 0
  };
  let accidentalExtubations = 0;
  extubationsEvos.forEach(e => {
    const m = e.motivo_fim_vm || '';
    if (m.includes('Fim de desmame')) extubationsBreakdown['Fim de desmame ventilatório']++;
    else if (m === 'Extubação a critério médico') extubationsBreakdown['Extubação a critério médico']++;
    else if (m === 'Extubação acidental') {
      extubationsBreakdown['Extubação acidental']++;
      accidentalExtubations++;
    }
    else extubationsBreakdown['Extubação']++;
  });

  const failuresEvos = getUniqueEventsPerDay(periodEvos, e => e.falha_extubacao);
  const patientsWithFailure = new Set(failuresEvos.map(e => e.admission_id)).size;
  const failuresBreakdown: Record<string, number> = {};
  failuresEvos.forEach(e => {
    const motive = e.motivo_falha_ext || 'Outros / Não Especificado';
    failuresBreakdown[motive] = (failuresBreakdown[motive] || 0) + 1;
  });

  const reintubationsEvos = getUniqueEventsPerDay(periodEvos, e => e.is_reintubacao);
  const treSuccessEvos = getUniqueEventsPerDay(periodEvos, e => e.tre_elegivel === true);
  const treFailEvos = getUniqueEventsPerDay(periodEvos, e => e.tre_elegivel === false);
  
  const patientsReintubated = new Set(reintubationsEvos.map(e => e.admission_id)).size;
  const reintMotives: Record<string, number> = {};
  reintubationsEvos.forEach(e => {
    const motive = e.motivo_reintubacao || 'Outros / Não Especificado';
    reintMotives[motive] = (reintMotives[motive] || 0) + 1;
  });

  // Taxas de Qualidade
  const totalExtubations = extubationsEvos.length;
  const totalExtubationsPlanned = extubationsEvos.filter(e => 
    e.motivo_fim_vm === 'Extubação a critério médico' ||
    e.motivo_fim_vm === 'Extubação' ||
    e.motivo_fim_vm === 'Fim de desmame ventilatório'
  ).length;
  const totalReintubations = reintubationsEvos.length;
  const totalFailures = failuresEvos.length;

  const reintubationRate48h = totalExtubations > 0 
    ? Math.min(100, Math.max(0, (totalReintubations / totalExtubations) * 100)).toFixed(1) 
    : '0';
  const plannedSafe = totalExtubationsPlanned > 0 ? totalExtubationsPlanned : totalExtubations;
  const extubationSuccessRate = plannedSafe > 0 
    ? Math.min(100, Math.max(0, ((plannedSafe - Math.min(plannedSafe, totalReintubations)) / plannedSafe) * 100)).toFixed(1) 
    : '0';

  // 2. Breakdown por Turno (Censo Diário)
  const dailyShiftBreakdown: any = {
    intubated: {},
    o2: {},
    vni: {},
    tqt: {},
    tqtVm: {},
    tqtOutsideVm: {},
    intubation: {},
    extubation: {},
    reintubation: {},
    failure: {},
    treFail: {},
    treSuccess: {},
    outcome: {},
  };

  const initDayShift = (day: number, shift: string) => {
    const categories = ['intubated', 'o2', 'vni', 'tqt', 'tqtVm', 'tqtOutsideVm', 'intubation', 'extubation', 'reintubation', 'failure', 'treFail', 'treSuccess', 'outcome'];
    categories.forEach(cat => {
      if (!dailyShiftBreakdown[cat][day]) {
        const shifts = { 'Manhã': 0, 'Tarde': 0, 'Noite': 0, 'Extraordinário': 0 };
        const details = { 'Manhã_details': [], 'Tarde_details': [], 'Noite_details': [], 'Extraordinário_details': [] };
        dailyShiftBreakdown[cat][day] = { ...shifts, ...details };
      }
      
      if (dailyShiftBreakdown[cat][day][shift] === undefined) {
        dailyShiftBreakdown[cat][day][shift] = 0;
      }
      if (!dailyShiftBreakdown[cat][day][`${shift}_details`]) {
        dailyShiftBreakdown[cat][day][`${shift}_details`] = [];
      }
    });
  };

  // 2.1 Eventos (Intubação, Extubação, Falhas, TRE) - Baseado em Evoluções Reais
  // Usamos as listas deduplicadas para que o somatório da tabela bata com os cards superiores
  intubationsEvos.forEach(e => {
    const d = new Date(e.created_at);
    const day = d.getDate();
    const shift = e.turno || 'Extraordinário';
    const patientName = admissionsWithCorrectStatus.find(a => a.id === e.admission_id)?.patient_name || 'Desconhecido';
    initDayShift(day, shift);
    dailyShiftBreakdown.intubation[day][shift]++;
    dailyShiftBreakdown.intubation[day][`${shift}_details`].push(patientName);
  });

  extubationsEvos.forEach(e => {
    const d = new Date(e.created_at);
    const day = d.getDate();
    const shift = e.turno || 'Extraordinário';
    const patientName = admissionsWithCorrectStatus.find(a => a.id === e.admission_id)?.patient_name || 'Desconhecido';
    initDayShift(day, shift);
    dailyShiftBreakdown.extubation[day][shift]++;
    dailyShiftBreakdown.extubation[day][`${shift}_details`].push(patientName);
  });

  reintubationsEvos.forEach(e => {
    const d = new Date(e.created_at);
    const day = d.getDate();
    const shift = e.turno || 'Extraordinário';
    const patientName = admissionsWithCorrectStatus.find(a => a.id === e.admission_id)?.patient_name || 'Desconhecido';
    initDayShift(day, shift);
    dailyShiftBreakdown.reintubation[day][shift]++;
    dailyShiftBreakdown.reintubation[day][`${shift}_details`].push(patientName);
  });

  failuresEvos.forEach(e => {
    const d = new Date(e.created_at);
    const day = d.getDate();
    const shift = e.turno || 'Extraordinário';
    const patientName = admissionsWithCorrectStatus.find(a => a.id === e.admission_id)?.patient_name || 'Desconhecido';
    initDayShift(day, shift);
    dailyShiftBreakdown.failure[day][shift]++;
    dailyShiftBreakdown.failure[day][`${shift}_details`].push(patientName);
  });

  // TRE Successes (tre_elegivel === true) - Deduplicated per day
  treSuccessEvos.forEach(e => {
    const d = new Date(e.created_at);
    const day = d.getDate();
    const shift = e.turno || 'Extraordinário';
    const patientName = admissionsWithCorrectStatus.find(a => a.id === e.admission_id)?.patient_name || 'Desconhecido';
    initDayShift(day, shift);
    dailyShiftBreakdown.treSuccess[day][shift]++;
    dailyShiftBreakdown.treSuccess[day][`${shift}_details`].push(patientName);
  });

  // TRE Failures (tre_elegivel === false) - Deduplicated per day
  treFailEvos.forEach(e => {
    const d = new Date(e.created_at);
    const day = d.getDate();
    const shift = e.turno || 'Extraordinário';
    const patientName = admissionsWithCorrectStatus.find(a => a.id === e.admission_id)?.patient_name || 'Desconhecido';
    initDayShift(day, shift);
    dailyShiftBreakdown.treFail[day][shift]++;
    dailyShiftBreakdown.treFail[day][`${shift}_details`].push(patientName);
  });

  // Outcomes (Desfechos)
  Array.from(officialOutcomeEvoMap.values()).forEach(e => {
    const d = new Date(e.created_at);
    const day = d.getDate();
    const shift = e.turno || 'Extraordinário';
    const patientName = admissionsWithCorrectStatus.find(a => a.id === e.admission_id)?.patient_name || 'Desconhecido';
    initDayShift(day, shift);
    dailyShiftBreakdown.outcome[day][shift]++;
    dailyShiftBreakdown.outcome[day][`${shift}_details`].push(`${patientName} (${e.desfecho_plantao})`);
  });

  // 2.2 Censo de Suporte (VM, TQT, O2) - Baseado no Estado do Paciente (Resolve Evoluções Faltantes)
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const censusShifts = [
    { name: 'Manhã', hour: 10 },
    { name: 'Tarde', hour: 16 },
    { name: 'Noite', hour: 22 }
  ];

  for (let d = 1; d <= daysInMonth; d++) {
    censusShifts.forEach(shiftObj => {
      const shiftName = shiftObj.name;
      initDayShift(d, shiftName);
      
      const refTime = new Date(year, month, d, shiftObj.hour, 0, 0);

      const activeAtRef = admissionsWithCorrectStatus.filter(adm => {
        const admitDate = new Date(adm.created_at);
        const outcomeDate = adm.outcome_date ? new Date(adm.outcome_date) : null;
        return admitDate <= refTime && (!outcomeDate || outcomeDate >= refTime);
      });

      activeAtRef.forEach(adm => {
        const pEvosBefore = evolutions
          .filter(e => e.admission_id === adm.id && new Date(e.created_at) <= refTime)
          .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        
        const lastState = pEvosBefore[0] || adm;
        const isVni = !!lastState.is_vni || (lastState.outro_disp && lastState.outro_disp.includes('VNI'));

        if (lastState.is_vm) {
          dailyShiftBreakdown.intubated[d][shiftName]++;
          dailyShiftBreakdown.intubated[d][`${shiftName}_details`].push(adm.patient_name);
          if (lastState.tipo_via_aerea === 'TQT') {
            dailyShiftBreakdown.tqt[d][shiftName]++;
            dailyShiftBreakdown.tqt[d][`${shiftName}_details`].push(adm.patient_name);
            dailyShiftBreakdown.tqtVm[d][shiftName]++;
            dailyShiftBreakdown.tqtVm[d][`${shiftName}_details`].push(adm.patient_name);
          }
        } else if (isVni) {
          dailyShiftBreakdown.vni[d][shiftName]++;
          dailyShiftBreakdown.vni[d][`${shiftName}_details`].push(adm.patient_name);
        } else if (lastState.outro_disp && lastState.outro_disp !== 'Ar Ambiente') {
          dailyShiftBreakdown.o2[d][shiftName]++;
          dailyShiftBreakdown.o2[d][`${shiftName}_details`].push(adm.patient_name);
        }

        if (lastState.tipo_via_aerea === 'TQT' && !lastState.is_vm) {
          dailyShiftBreakdown.tqtOutsideVm[d][shiftName]++;
          dailyShiftBreakdown.tqtOutsideVm[d][`${shiftName}_details`].push(adm.patient_name);
        }
      });
    });
  }

  // 3. Censo Diário e Perfil (Usando lógica de Patient-Days para maior precisão)
  const allPatientDays = calculatePatientDays(admissionsWithCorrectStatus, periodEvos, startDate, endDate);
  
  const normalize = (val: any) => (val || '').toString().trim().toUpperCase();
  const targetPosto = posto && posto !== 'todos' ? normalize(posto) : null;

  // Filter patient days by posto if specified
  const filteredPatientDays = targetPosto 
    ? allPatientDays.filter(pd => normalize(pd.posto) === targetPosto)
    : allPatientDays;

  const monthlyMetrics = aggregateMonthlyMetrics(filteredPatientDays);

  const dailyStats: Record<number, any> = {};

  // Censo do dia anterior ao início do mês (Dia 0)
  const day0Boundary = new Date(year, month, 1, 0, 0, 0);
  const activeDay0 = admissionsWithCorrectStatus.filter(adm => {
    const admitDate = new Date(adm.created_at);
    const outcomeDate = adm.outcome_date ? new Date(adm.outcome_date) : null;
    const isCorrectPosto = !targetPosto || normalize(adm.posto) === targetPosto;
    return admitDate < day0Boundary && (!outcomeDate || outcomeDate >= day0Boundary) && isCorrectPosto;
  });
  dailyStats[0] = { patients: activeDay0.length };

  for (let d = 1; d <= daysInMonth; d++) {
    const dayDateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const dayPatientDays = filteredPatientDays.filter(pd => format(pd.date, 'yyyy-MM-dd') === dayDateStr);
    
    const activePatientsOnDay = admissionsWithCorrectStatus.filter(adm => {
      const admitDate = new Date(adm.created_at);
      const outcomeDate = adm.outcome_date ? new Date(adm.outcome_date) : null;
      const nextDayStart = new Date(year, month, d + 1, 0, 0, 0);
      const isCorrectPosto = !targetPosto || normalize(adm.posto) === targetPosto;
      return admitDate < nextDayStart && (!outcomeDate || outcomeDate >= nextDayStart) && isCorrectPosto;
    });

    const getPatientName = (id: string) => admissionsWithCorrectStatus.find(a => a.id === id)?.patient_name || 'Desconhecido';
    const getPatientBed = (id: string) => admissionsWithCorrectStatus.find(a => a.id === id)?.leito || '--';

    const intubatedDetails = dayPatientDays.filter(pd => pd.isVm).map(pd => ({ patient: getPatientName(pd.admissionId), posto: pd.posto, leito: pd.bed || getPatientBed(pd.admissionId) }));
    const totDetails = dayPatientDays.filter(pd => pd.isVm && !pd.isTqt).map(pd => ({ patient: getPatientName(pd.admissionId), posto: pd.posto, leito: pd.bed || getPatientBed(pd.admissionId) }));
    const tqtDetails = dayPatientDays.filter(pd => pd.isTqt).map(pd => ({ patient: getPatientName(pd.admissionId), posto: pd.posto, leito: pd.bed || getPatientBed(pd.admissionId) }));
    const tqtVmDetails = dayPatientDays.filter(pd => pd.isTqt && pd.isVm).map(pd => ({ patient: getPatientName(pd.admissionId), posto: pd.posto, leito: pd.bed || getPatientBed(pd.admissionId) }));
    const tqtOutsideVmDetails = dayPatientDays.filter(pd => pd.isTqt && !pd.isVm).map(pd => ({ patient: getPatientName(pd.admissionId), posto: pd.posto, leito: pd.bed || getPatientBed(pd.admissionId) }));
    const o2Details = dayPatientDays.filter(pd => pd.isO2).map(pd => ({ patient: getPatientName(pd.admissionId), posto: pd.posto, leito: pd.bed || getPatientBed(pd.admissionId) }));
    const vniDetails = dayPatientDays.filter(pd => pd.isVni).map(pd => ({ patient: getPatientName(pd.admissionId), posto: pd.posto, leito: pd.bed || getPatientBed(pd.admissionId) }));

    const outcomesOnDay = Array.from(officialOutcomeEvoMap.values()).filter(e => {
      const evoDate = new Date(e.created_at);
      const isCorrectPosto = !targetPosto || normalize(e.posto || admissionsWithCorrectStatus.find(a => a.id === e.admission_id)?.posto) === targetPosto;
      return evoDate.getUTCFullYear() === year && evoDate.getUTCMonth() === month && evoDate.getUTCDate() === d && isCorrectPosto;
    });

    const dayOutcomesMap: Record<string, number> = {};
    outcomesOnDay.forEach(o => {
      dayOutcomesMap[o.desfecho_plantao] = (dayOutcomesMap[o.desfecho_plantao] || 0) + 1;
    });

    const admissionsOnDay = admissionsWithCorrectStatus.filter(adm => {
      const admitDate = new Date(adm.created_at);
      const isCorrectPosto = !targetPosto || normalize(adm.posto) === targetPosto;
      return admitDate.getUTCDate() === d && admitDate.getUTCMonth() === month && admitDate.getUTCFullYear() === year && isCorrectPosto;
    });

    const treSuccessOnDay = treSuccessEvos.filter(e => {
      const evoDate = new Date(e.created_at);
      const isCorrectPosto = !targetPosto || normalize(e.assignedPosto) === targetPosto;
      return evoDate.getUTCDate() === d && evoDate.getUTCMonth() === month && evoDate.getUTCFullYear() === year && isCorrectPosto;
    });
    
    const treNotPerformedOnDay = treFailEvos.filter(e => {
      const evoDate = new Date(e.created_at);
      const isCorrectPosto = !targetPosto || normalize(e.assignedPosto) === targetPosto;
      return evoDate.getUTCDate() === d && evoDate.getUTCMonth() === month && evoDate.getUTCFullYear() === year && isCorrectPosto;
    });

    const treFailOnDay = treNotPerformedOnDay.filter(e => e.motivo_nao_tre === 'Falha no TRE');
    const treActuallyNotPerformedOnDay = treNotPerformedOnDay.filter(e => e.motivo_nao_tre !== 'Falha no TRE');
    
    const extubationsOnDay = extubationsEvos.filter(e => {
      const evoDate = new Date(e.created_at);
      const isCorrectPosto = !targetPosto || normalize(e.assignedPosto) === targetPosto;
      return evoDate.getUTCDate() === d && evoDate.getUTCMonth() === month && evoDate.getUTCFullYear() === year && isCorrectPosto;
    });
    
    const failuresOnDay = failuresEvos.filter(e => {
      const evoDate = new Date(e.created_at);
      const isCorrectPosto = !targetPosto || normalize(e.assignedPosto) === targetPosto;
      return evoDate.getUTCDate() === d && evoDate.getUTCMonth() === month && evoDate.getUTCFullYear() === year && isCorrectPosto;
    });

    dailyStats[d] = {
      patients: activePatientsOnDay.length,
      activeDetails: activePatientsOnDay.map(adm => ({ patient: adm.patient_name, posto: adm.posto, admitDate: adm.created_at })),
      admissionsCount: admissionsOnDay.length,
      admissionDetails: admissionsOnDay.map(adm => ({ patient: adm.patient_name, posto: adm.posto, admitDate: adm.created_at })),
      outcomes: dayOutcomesMap,
      outcomeDetails: outcomesOnDay.map(o => ({ 
        patient: admissionsWithCorrectStatus.find(a => a.id === o.admission_id)?.patient_name || 'Desconhecido',
        type: o.desfecho_plantao,
        posto: o.posto
      })),
      intubatedDetails,
      totDetails,
      tqtDetails,
      tqtVmDetails,
      tqtOutsideVmDetails,
      o2Details,
      vniDetails,
      tqtVmCount: tqtVmDetails.length,
      tqtOutsideVmCount: tqtOutsideVmDetails.length,
      tqtArAmbienteDetails: dayPatientDays.filter(pd => pd.isTqt && !pd.isVm && !pd.isO2 && !pd.isVni).map(pd => ({ patient: getPatientName(pd.admissionId), posto: pd.posto, leito: pd.bed || getPatientBed(pd.admissionId) })),
      tqtArAmbienteCount: dayPatientDays.filter(pd => pd.isTqt && !pd.isVm && !pd.isO2 && !pd.isVni).length,
      arAmbienteDetails: (() => {
        const list = dayPatientDays.filter(pd => !pd.isVm && !pd.isTqt && !pd.isO2 && !pd.isVni).map(pd => ({ 
          patient: getPatientName(pd.admissionId), 
          posto: pd.posto, 
          leito: pd.bed || getPatientBed(pd.admissionId),
          admissionId: pd.admissionId
        }));
        const trackedIds = new Set([
          ...totDetails.map((p: any) => p.admissionId || p.patient),
          ...tqtVmDetails.map((p: any) => p.admissionId || p.patient),
          ...tqtOutsideVmDetails.map((p: any) => p.admissionId || p.patient),
          ...o2Details.map((p: any) => p.admissionId || p.patient),
          ...list.map((p: any) => p.admissionId || p.patient)
        ]);
        activePatientsOnDay.forEach(adm => {
          if (!trackedIds.has(adm.id) && !trackedIds.has(adm.patient_name)) {
            list.push({
              patient: adm.patient_name,
              posto: adm.posto,
              leito: adm.leito || '--',
              admissionId: adm.id
            });
            trackedIds.add(adm.id);
          }
        });
        return list;
      })(),
      arAmbienteCount: dayPatientDays.filter(pd => !pd.isVm && !pd.isTqt && !pd.isO2 && !pd.isVni).length,
      treSuccessCount: treSuccessOnDay.length,
      treFailCount: treFailOnDay.length,
      treNotPerformedCount: treActuallyNotPerformedOnDay.length,
      trePerformedCount: treSuccessOnDay.length + treFailOnDay.length,
      extubationsCount: extubationsOnDay.length,
      extubationsMedicalCount: extubationsOnDay.filter(e => ['Extubação a critério médico', 'Extubação', 'Fim de desmame ventilatório'].includes(e.motivo_fim_vm)).length,
      extubationsAccidentalCount: extubationsOnDay.filter(e => e.motivo_fim_vm === 'Extubação acidental').length,
      extubationsFailureCount: failuresOnDay.length
    };
  }

  const totalAdmitted = admissionsWithCorrectStatus.filter(a => {
    const d = new Date(a.created_at);
    const isCorrectPosto = !targetPosto || normalize(a.posto) === targetPosto;
    return d >= startDate && d <= endDate && isCorrectPosto;
  }).length;

  const currentActive = admissionsWithCorrectStatus.filter(a => a.is_active && (!targetPosto || normalize(a.posto) === targetPosto)).length;

  const males = admissionsWithCorrectStatus.filter(a => a.gender === 'M' && (!targetPosto || normalize(a.posto) === targetPosto)).length;
  const females = admissionsWithCorrectStatus.filter(a => a.gender === 'F' && (!targetPosto || normalize(a.posto) === targetPosto)).length;
  const relevantAdms = admissionsWithCorrectStatus.filter(a => !targetPosto || normalize(a.posto) === targetPosto);
  const avgAge = relevantAdms.length > 0 ? (relevantAdms.reduce((acc, a) => acc + (parseInt(a.age) || 0), 0) / relevantAdms.length).toFixed(1) : 0;
  const vmAdms = relevantAdms.filter(a => a.is_vm);
  const avgAgeVm = vmAdms.length > 0 ? (vmAdms.reduce((acc, a) => acc + (parseInt(a.age) || 0), 0) / vmAdms.length).toFixed(1) : 0;

  const metasCounts: Record<string, number> = {};
  const condutasCounts: Record<string, number> = {};

  periodEvos.forEach(e => {
    (e.metas_motoras || []).forEach((m: string) => metasCounts[m] = (metasCounts[m] || 0) + 1);
    (e.metas_resp || []).forEach((m: string) => metasCounts[m] = (metasCounts[m] || 0) + 1);
    (e.condutas_motoras || []).forEach((c: string) => condutasCounts[c] = (condutasCounts[c] || 0) + 1);
    (e.condutas_resp || []).forEach((c: string) => condutasCounts[c] = (condutasCounts[c] || 0) + 1);
  });

  const patientDetails: any[] = [];
  const relevantAdmissionIds = new Set(filteredPatientDays.map(pd => pd.admissionId));
  admissionsWithCorrectStatus.filter(a => relevantAdmissionIds.has(a.id)).forEach(adm => {
    const pEvos = evolutions.filter(e => e.admission_id === adm.id);
    const lastEvo = pEvos[pEvos.length - 1];
    if (!lastEvo) return;

    // Find the last valid IMS and MRC scores from the patient's evolutions
    const validImsEvos = pEvos.filter(e => e.ims_score && !isNaN(parseInt(e.ims_score)));
    const validMrcEvos = pEvos.filter(e => e.forca_muscular && !isNaN(parseInt(e.forca_muscular)));

    const lastValidImsEvo = validImsEvos[validImsEvos.length - 1];
    const firstValidImsEvo = validImsEvos[0];
    const admIms = parseInt(adm.ims_score);
    const baseIms = !isNaN(admIms) ? admIms : (firstValidImsEvo ? parseInt(firstValidImsEvo.ims_score) : 0);
    const evoIms = lastValidImsEvo ? parseInt(lastValidImsEvo.ims_score) : baseIms;
    const imsVar = evoIms - baseIms;

    const lastValidMrcEvo = validMrcEvos[validMrcEvos.length - 1];
    const firstValidMrcEvo = validMrcEvos[0];
    const admMrc = parseInt(adm.mrc_score);
    const baseMrc = !isNaN(admMrc) ? admMrc : (firstValidMrcEvo ? parseInt(firstValidMrcEvo.forca_muscular) : 0);
    const evoMrc = lastValidMrcEvo ? parseInt(lastValidMrcEvo.forca_muscular) : baseMrc;
    const mrcVar = evoMrc - baseMrc;

    const admitDate = new Date(adm.created_at);
    const outcomeDate = adm.is_active ? new Date() : new Date(adm.outcome_date!);
    const stayDays = Math.max(1, differenceInDays(outcomeDate, admitDate));
    
    // Dias de VM baseados na lógica de Patient-Days (mais robusto que contar evoluções)
    // Se houver filtro de posto, contamos apenas os dias de VM naquele posto
    const vmDaysInMonth = filteredPatientDays.filter(pd => pd.admissionId === adm.id && pd.isVm).length;
    
    // Para moradores, precisamos saber o total de dias de VM desde a admissão.
    // Como não temos todas as evoluções históricas aqui, usamos uma estimativa baseada na data de admissão
    // ou assumimos que se ele está em VM no mês, ele estava em VM desde a admissão se is_vm era true na admissão.
    const totalVmDaysEstimate = adm.is_vm ? stayDays : vmDaysInMonth;

    let respiratoryStatus = 'Ar Ambiente';
    if (lastEvo.is_vm) {
      respiratoryStatus = 'VM';
    } else if (lastEvo.outro_disp && lastEvo.outro_disp !== 'Ar Ambiente') {
      respiratoryStatus = lastEvo.outro_disp;
    }

    patientDetails.push({
      id: adm.id,
      name: adm.patient_name,
      posto: adm.posto,
      leito: adm.leito,
      stayDays,
      vmDays: vmDaysInMonth,
      totalVmDays: totalVmDaysEstimate,
      admissionIms: baseIms,
      dischargeIms: evoIms,
      imsVar,
      admissionMrc: baseMrc,
      dischargeMrc: evoMrc,
      mrcVar,
      isActive: adm.is_active,
      status: adm.is_active ? 'No setor' : (adm.desfecho_plantao || 'Alta'),
      outcomeType: adm.is_active ? 'Ativo' : (adm.desfecho_plantao?.toUpperCase().includes('OBITO') ? 'Óbito' : 'Alta'),
      hasIms: !isNaN(admIms) || validImsEvos.length > 0,
      hasMrc: !isNaN(admMrc) || validMrcEvos.length > 0,
      respiratoryStatus,
      admissionDate: adm.created_at,
      outcomeDate: adm.outcome_date
    });
  });

  const treFailMotives: Record<string, number> = {};
  treFailEvos.forEach(e => {
    if (e.motivo_nao_tre) {
      treFailMotives[e.motivo_nao_tre] = (treFailMotives[e.motivo_nao_tre] || 0) + 1;
    }
  });

  const lastEvosByPatient = Array.from(periodEvos.reduce((acc, e) => acc.set(e.admission_id, e), new Map()).values());

  const patientsWithVm = patientDetails.filter(p => p.vmDays > 0);
  const avgVmDays = patientsWithVm.length > 0 ? (patientsWithVm.reduce((acc, p) => acc + p.vmDays, 0) / patientsWithVm.length).toFixed(1) : 0;
  
  const avgImsChange = patientDetails.length > 0 ? (patientDetails.reduce((acc, p) => acc + p.imsVar, 0) / patientDetails.length).toFixed(1) : 0;
  const avgMrcChange = patientDetails.length > 0 ? (patientDetails.reduce((acc, p) => acc + p.mrcVar, 0) / patientDetails.length).toFixed(1) : 0;

  const timeToTreList: number[] = [];
  const weaningTimeList: number[] = [];
  
  admissionsWithCorrectStatus.forEach(adm => {
    const pEvos = evolutions.filter(e => e.admission_id === adm.id).sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
    
    // Data inicial de ventilação real (estimada se começou antes do mês)
    let actualVentStart: Date | null = null;
    const firstVmEvo = pEvos.find(e => e.is_vm || e.nova_intubacao);
    
    if (firstVmEvo) {
      const evoDate = new Date(firstVmEvo.created_at);
      // Se a primeira evolução do mês já é VM, e o paciente já estava admitido antes,
      // e ele já entrou em VM (adm.is_vm), usamos a data de admissão.
      if (evoDate.getTime() <= startDate.getTime() + 86400000 && adm.is_vm) {
        actualVentStart = new Date(adm.created_at);
      } else {
        actualVentStart = evoDate;
      }
    }

    if (actualVentStart) {
      const firstSuccessTre = pEvos.find(e => e.tre_elegivel === true && new Date(e.created_at) >= actualVentStart!);
      if (firstSuccessTre) {
        const diff = differenceInDays(new Date(firstSuccessTre.created_at), actualVentStart);
        timeToTreList.push(Math.max(0, diff));
        
        // Weaning Time: Do primeiro TRE até a extubação
        const actualExtubation = pEvos.find(e => e.fim_vm === true && e.motivo_fim_vm !== 'Óbito' && new Date(e.created_at) >= new Date(firstSuccessTre.created_at));
        if (actualExtubation) {
          const weaningDiff = differenceInDays(new Date(actualExtubation.created_at), new Date(firstSuccessTre.created_at));
          weaningTimeList.push(Math.max(0, weaningDiff));
        }
      }
    }
  });

  const avgTimeToTre = timeToTreList.length > 0 ? (timeToTreList.reduce((a, b) => a + b, 0) / timeToTreList.length).toFixed(1) : '-';
  const avgWeaningTime = weaningTimeList.length > 0 ? (weaningTimeList.reduce((a, b) => a + b, 0) / weaningTimeList.length).toFixed(1) : '-';

  // Mortalidade Padronizada e Permanência por Desfecho
  const vmPatientIds = new Set(evolutions.filter(e => e.is_vm).map(e => e.admission_id));
  
  // FILTRAR outcomesList pelo período selecionado para evitar contagem de meses anteriores/posteriores
  const outcomesList = Array.from(officialOutcomeEvoMap.values()).filter(o => {
    const d = new Date(o.created_at);
    return d >= startDate && d <= endDate;
  });
  
  const deathsVm = outcomesList.filter(o => o.desfecho_plantao === 'Óbito' && vmPatientIds.has(o.admission_id)).length;
  const deathsNonVm = outcomesList.filter(o => o.desfecho_plantao === 'Óbito' && !vmPatientIds.has(o.admission_id)).length;
  
  const stayAlta = patientDetails.filter(p => !p.isActive && p.respiratoryStatus !== 'Óbito' && p.outcomeDate && new Date(p.outcomeDate) >= startDate && new Date(p.outcomeDate) <= endDate);
  const stayObito = patientDetails.filter(p => !p.isActive && (p.respiratoryStatus === 'Óbito' || outcomesList.find(o => o.admission_id === p.id)?.desfecho_plantao === 'Óbito'));
  
  const avgStayAlta = stayAlta.length > 0 ? (stayAlta.reduce((acc, p) => acc + p.stayDays, 0) / stayAlta.length).toFixed(1) : '-';
  const avgStayObito = stayObito.length > 0 ? (stayObito.reduce((acc, p) => acc + p.stayDays, 0) / stayObito.length).toFixed(1) : '-';

  // Densidade de VM (VM-Days / Patient-Days)
  const totalPatientDaysInMonth = filteredPatientDays.length;
  const totalVmDaysInMonth = filteredPatientDays.filter(pd => pd.isVm).length;
  const vmDensity = totalPatientDaysInMonth > 0 ? ((totalVmDaysInMonth / totalPatientDaysInMonth) * 100).toFixed(1) : '0';

  // Breakdown por Posto (para visão global)
  const breakdownByPosto: Record<string, any> = {};
  if (posto === 'todos') {
    const normalize = (val: any) => (val || '').toString().trim().toUpperCase();
    
    // 1. Identificar todos os postos que têm atividade (admissões ou eventos)
    const activePostos = new Set<string>(['A', 'B']);
    admissionsWithCorrectStatus.forEach(a => {
      const p = normalize(a.posto);
      if (p) activePostos.add(p);
    });
    
    // Garantir que postos que aparecem nos eventos também estejam na lista
    intubationsEvos.forEach(e => { if (normalize(e.assignedPosto)) activePostos.add(normalize(e.assignedPosto)); });
    
    const sortedPostos = Array.from(activePostos).sort();

    // 2. Inicializar o objeto de breakdown
    const createEmptyStats = () => ({
      admissions: 0,
      outcomes: 0,
      deaths: 0,
      discharges: 0,
      intubations: 0,
      extubations: 0,
      reintubations: 0,
      failures: 0,
      activePatients: 0,
      o2Days: 0,
      tqtVmDays: 0,
      tqtOutsideVmDays: 0,
      vniDays: 0,
      vmPatients: 0
    });

    sortedPostos.forEach(p => {
      breakdownByPosto[p] = createEmptyStats();
    });

    // 3. Distribuir Admissões e Pacientes Ativos
    admissionsWithCorrectStatus.forEach(a => {
      const p = normalize(a.posto);
      if (p && breakdownByPosto[p]) {
        if (a.is_active) breakdownByPosto[p].activePatients++;
        const d = new Date(a.created_at);
        if (d >= startDate && d <= endDate) breakdownByPosto[p].admissions++;
      }
    });

    // 4. Distribuir Eventos Respiratórios (Usando as listas já deduplicadas)
    // Isso garante que a soma dos postos seja EXATAMENTE igual ao global
    intubationsEvos.forEach(e => {
      const p = normalize(e.assignedPosto);
      if (p) {
        if (!breakdownByPosto[p]) breakdownByPosto[p] = createEmptyStats();
        breakdownByPosto[p].intubations++;
      }
    });
    extubationsEvos.forEach(e => {
      const p = normalize(e.assignedPosto);
      if (p) {
        if (!breakdownByPosto[p]) breakdownByPosto[p] = createEmptyStats();
        breakdownByPosto[p].extubations++;
      }
    });
    reintubationsEvos.forEach(e => {
      const p = normalize(e.assignedPosto);
      if (p) {
        if (!breakdownByPosto[p]) breakdownByPosto[p] = createEmptyStats();
        breakdownByPosto[p].reintubations++;
      }
    });
    failuresEvos.forEach(e => {
      const p = normalize(e.assignedPosto);
      if (p) {
        if (!breakdownByPosto[p]) breakdownByPosto[p] = createEmptyStats();
        breakdownByPosto[p].failures++;
      }
    });

    // 5. Distribuir Desfechos
    outcomesList.forEach(o => {
      const adm = admissionsWithCorrectStatus.find(a => a.id === o.admission_id);
      const p = normalize(o.posto || adm?.posto);
      if (p) {
        if (!breakdownByPosto[p]) breakdownByPosto[p] = createEmptyStats();
        breakdownByPosto[p].outcomes++;
        if (o.desfecho_plantao === 'Óbito') breakdownByPosto[p].deaths++;
        if (o.desfecho_plantao === 'Alta') breakdownByPosto[p].discharges++;
      }
    });

    // 6. Distribuir Métricas de Suporte (Patient-Days)
    allPatientDays.forEach(pd => {
      const p = normalize(pd.posto);
      if (p && breakdownByPosto[p]) {
        if (pd.isO2) breakdownByPosto[p].o2Days++;
        if (pd.isTqt && pd.isVm) breakdownByPosto[p].tqtVmDays++;
        if (pd.isTqt && !pd.isVm) breakdownByPosto[p].tqtOutsideVmDays++;
        if (pd.isVni) breakdownByPosto[p].vniDays++;
      }
    });

    // 7. Distribuir Pacientes Únicos por Suporte
    const patientsByPostoVm = new Map<string, Set<string>>();

    allPatientDays.forEach(pd => {
      const p = normalize(pd.posto);
      if (p) {
        if (pd.isVm) {
          if (!patientsByPostoVm.has(p)) patientsByPostoVm.set(p, new Set());
          patientsByPostoVm.get(p)!.add(pd.admissionId);
        }
      }
    });

    patientsByPostoVm.forEach((set, p) => {
      if (breakdownByPosto[p]) breakdownByPosto[p].vmPatients = set.size;
    });
  }

  // 8. Lista Completa de Todos os Pacientes no Mês (com indicação se ainda está no setor, óbito ou alta)
  const monthPatients: any[] = [];
  const relevantMonthAdms = admissionsWithCorrectStatus.filter(adm => {
    const isCorrectPosto = !targetPosto || normalize(adm.posto) === targetPosto;
    return isCorrectPosto;
  });

  relevantMonthAdms.forEach(adm => {
    const admitDate = new Date(adm.created_at);
    const outcomeDate = adm.outcome_date ? new Date(adm.outcome_date) : null;
    
    // Verifica se esteve presente durante o mês selecionado
    if (admitDate > endDate) return;
    if (outcomeDate && outcomeDate < startDate) return;

    // Determina o status no mês
    let status: 'No setor' | 'Alta' | 'Óbito' | 'Transferência' = 'No setor';
    let outcomeType = '';
    
    if (outcomeDate && outcomeDate <= endDate) {
      const dNorm = (adm.desfecho_plantao || '').toUpperCase();
      if (dNorm.includes('OBITO') || dNorm.includes('ÓBITO')) {
        status = 'Óbito';
        outcomeType = 'Óbito';
      } else if (dNorm.includes('ALTA')) {
        status = 'Alta';
        outcomeType = 'Alta';
      } else if (dNorm.includes('TRANSF')) {
        status = 'Transferência';
        outcomeType = 'Transferência';
      } else {
        status = (adm.desfecho_plantao || 'Alta') as any;
        outcomeType = adm.desfecho_plantao || 'Alta';
      }
    } else {
      status = 'No setor';
    }

    // Identifica o perfil de suporte respiratório do paciente no mês
    const patientDaysInMonth = filteredPatientDays.filter(pd => pd.admissionId === adm.id);
    const hadTot = patientDaysInMonth.some(pd => pd.isVm && !pd.isTqt);
    const hadTqtVm = patientDaysInMonth.some(pd => pd.isTqt && pd.isVm);
    const hadTqtAr = patientDaysInMonth.some(pd => pd.isTqt && !pd.isVm && !pd.isO2);
    const hadO2 = patientDaysInMonth.some(pd => pd.isO2);

    let respiratoryCategory = 'Ar Ambiente';
    if (hadTot) respiratoryCategory = 'TOT / IOT';
    else if (hadTqtVm) respiratoryCategory = 'TQT / VM';
    else if (hadTqtAr) respiratoryCategory = 'TQT / Ar Amb.';
    else if (hadO2) respiratoryCategory = 'Oxigênio';

    monthPatients.push({
      id: adm.id,
      patient: adm.patient_name,
      posto: (adm.posto || '').toString().trim() || 'N/I',
      leito: adm.leito || '--',
      status,
      outcomeType,
      admitDate: adm.created_at,
      outcomeDate: adm.outcome_date || null,
      respiratoryCategory,
      hadTot,
      hadTqtVm,
      hadTqtAr,
      hadO2,
      isArAmbiente: respiratoryCategory === 'Ar Ambiente',
      stayDays: Math.max(1, differenceInDays(outcomeDate && outcomeDate <= endDate ? outcomeDate : new Date(), admitDate))
    });
  });

  monthPatients.sort((a, b) => {
    if (a.status === 'No setor' && b.status !== 'No setor') return -1;
    if (a.status !== 'No setor' && b.status === 'No setor') return 1;
    return a.patient.localeCompare(b.patient);
  });

  const today = new Date();
  const isCurrentMonth = today.getMonth() === month && today.getFullYear() === year;
  const currentDay = isCurrentMonth ? today.getDate() : 0;
  const todayStats = currentDay > 0 ? dailyStats[currentDay] : null;

  return {
    isGlobal: posto === 'todos',
    breakdownByPosto,
    periodLabel: `${new Intl.DateTimeFormat('pt-BR', { month: 'long' }).format(startDate)} ${year}`,
    month,
    year,
    dailyStats,
    todayStats,
    monthPatients,
    monthlyMetrics,
    general: { 
      totalAdmitted, 
      currentlyActive: currentActive, 
      outcomesTotal: generalOutcomes,
      uniquePatients: new Set(filteredPatientDays.map(pd => pd.admissionId)).size, 
      genderDist: { 
        M: relevantAdms.length > 0 ? Math.round((males/relevantAdms.length)*100) : 0, 
        F: relevantAdms.length > 0 ? Math.round((females/relevantAdms.length)*100) : 0 
      }, 
      avgAge, 
      avgAgeVm,
      deathsVm,
      deathsNonVm,
      totalDeaths: deathsVm + deathsNonVm,
      totalDischarges: stayAlta.length,
      mortalityRate: (deathsVm + deathsNonVm + stayAlta.length) > 0 
        ? (((deathsVm + deathsNonVm) / (deathsVm + deathsNonVm + stayAlta.length)) * 100).toFixed(1) 
        : '0',
      avgStayAlta,
      avgStayObito
    },
    respSpec: { 
        intubations: intubationsEvos.length, 
        patientsIntubated,
        intubationMotives,
        extubations: extubationsEvos.length, 
        patientsExtubated,
        extubationsBreakdown,
        failures: failuresEvos.length, 
        patientsWithFailure,
        failuresBreakdown,
        reintubations: reintubationsEvos.length,
        patientsReintubated,
        reintMotives, 
        treFailMotives,
        avgVmDays,
        avgTimeToTre,
        avgWeaningTime,
        reintubationRate48h,
        extubationSuccessRate,
        vmDensity,
        accidentalExtubations,
        dailyShiftBreakdown,
        moradores: patientDetails.filter(p => p.totalVmDays > 14).map(p => ({ name: p.name, days: p.totalVmDays })),
        tqtVmCount: filteredPatientDays.filter(pd => pd.isTqt && pd.isVm).length,
        tqtOutsideVmCount: filteredPatientDays.filter(pd => pd.isTqt && !pd.isVm).length
    },
    respSupport: { 
      totalIntubated: filteredPatientDays.filter(pd => pd.isVm).length, 
      monthIntubated: filteredPatientDays.filter(pd => pd.isVm).length,
      totalTqt: filteredPatientDays.filter(pd => pd.isTqt).length, 
      monthTqt: filteredPatientDays.filter(pd => pd.isTqt).length,
      totalO2: filteredPatientDays.filter(pd => pd.isO2).length,
      monthO2: filteredPatientDays.filter(pd => pd.isO2).length,
      tqtArAmbiente: filteredPatientDays.filter(pd => pd.isTqt && !pd.isVm && !pd.isO2 && !pd.isVni).length, 
      vniTotalPatients: new Set(periodEvos.filter(e => e.outro_disp?.includes('VNI')).map(e => e.admission_id)).size, 
      vniUsageCount: filteredPatientDays.filter(pd => pd.isVni).length, 
      o2Interfaces: filteredPatientDays.filter(pd => pd.isO2 && pd.o2Interface).reduce((acc: any, pd) => {
        const intf = pd.o2Interface as string;
        acc[intf] = (acc[intf] || 0) + 1;
        return acc;
      }, {})
    },
    performance: { metasCounts, condutasCounts, patientDetails, avgImsChange, avgMrcChange }
  };
};

export const fetchDashboardData = async (): Promise<DashboardData | null> => null;
export const saveAdmission = async (d: any) => {
  const { data, error } = await supabase.from('admissions').insert([d]).select();
  if (error) {
    console.error("Erro ao salvar admissão:", error);
    throw error;
  }
  return { data, error: null };
};
export const updateAdmission = async (id: string, u: any) => {
  const { data, error } = await supabase.from('admissions').update(u).eq('id', id).select();
  if (error) {
    console.error("Erro ao atualizar admissão:", error);
    throw new Error(error.message || 'Erro ao atualizar registro do paciente.');
  }
  if (!data || (Array.isArray(data) && data.length === 0)) {
    throw new Error('Registro do paciente não encontrado para atualização.');
  }
  return { data, error: null };
};
export const deleteAdmission = async (id: string) => supabase.from('admissions').delete().eq('id', id);
export const findExistingPatient = async (name: string, birthDate: string) => {
  const { data } = await supabase
    .from('admissions')
    .select('*')
    .ilike('patient_name', name)
    .eq('birth_date', birthDate)
    .order('created_at', { ascending: false })
    .limit(1);
  return data && data.length > 0 ? data[0] : null;
};
export const fetchAdmissions = async (s?: string, posto?: string, onlyActive: boolean = false, leito?: string) => {
  const fetchAll = async (queryBuilder: any) => {
    let allData: any[] = [];
    let from = 0;
    const step = 1000;
    while (true) {
      const { data, error } = await queryBuilder.range(from, from + step - 1);
      if (error || !data) break;
      allData = allData.concat(data);
      if (data.length < step) break;
      from += step;
    }
    return allData;
  };

  let q = supabase.from('admissions').select('*').order('created_at', { ascending: false });
  if (s) q = q.ilike('patient_name', `%${s}%`);
  if (posto && posto !== 'todos') q = q.eq('posto', posto);
  if (leito && leito !== 'todos') q = q.eq('leito', leito);
  
  if (onlyActive) q = q.eq('is_active', true);
  
  const admissions = await fetchAll(q);
  if (!admissions || admissions.length === 0) return [];

  let evolutions: any[] = [];
  const batchSize = 100;
  for (let i = 0; i < admissions.length; i += batchSize) {
    const batchIds = admissions.slice(i, i + batchSize).map(a => a.id);
    const batchQuery = supabase
      .from('evolutions')
      .select('admission_id, desfecho_plantao, created_at')
      .in('admission_id', batchIds)
      .order('created_at', { ascending: false });
    
    const batchData = await fetchAll(batchQuery);
    evolutions = evolutions.concat(batchData);
  }

  const admissionsToFix: any[] = [];
  const bedMap = new Map<string, any>();

  const processedAdmissions = admissions.map(adm => {
    const latestEvo = evolutions?.find(e => e.admission_id === adm.id);
    const desfecho = latestEvo?.desfecho_plantao;
    let status = 'Em Unidade';
    let isActive = adm.is_active;
    
    // Verifica se tem desfecho na evolução mas continua ativo
    if (desfecho && !['CONTINUANTE', 'Nenhum', 'Em Unidade'].includes(desfecho)) {
      status = desfecho;
      if (isActive) {
        isActive = false;
        admissionsToFix.push({ ...adm, outcome_date: adm.outcome_date || latestEvo.created_at });
      }
    } else if (adm.is_active === false) {
      status = 'Alta';
      // Verifica se está inativo mas sem data de desfecho
      if (!adm.outcome_date) {
        const lastEvoDate = latestEvo?.created_at || adm.created_at;
        admissionsToFix.push({ ...adm, outcome_date: lastEvoDate });
      }
    }

    // Verifica se está ativo mas tem data de desfecho (inconsistência inversa)
    if (isActive && adm.outcome_date) {
      // Se ele tem data de desfecho, ele não deveria estar ativo. 
      // Priorizamos a inativação se a data de desfecho for válida.
      isActive = false;
      status = desfecho || 'Alta';
      admissionsToFix.push({ ...adm, outcome_date: adm.outcome_date });
    }

    // Verifica duplicidade de leitos para pacientes ativos
    if (isActive) {
      const bedKey = `${adm.posto}-${adm.leito}`;
      if (!bedMap.has(bedKey)) {
        bedMap.set(bedKey, adm); // Como a query é order by created_at desc, o primeiro é o mais recente
      } else {
        // Leito duplicado! O paciente mais antigo (este) deve receber alta administrativa
        isActive = false;
        status = 'Alta';
        admissionsToFix.push({ ...adm, outcome_date: adm.outcome_date || new Date().toISOString() });
      }
    }

    return {
      ...adm,
      is_active: isActive,
      status
    };
  });

  // Corrige as inconsistências no banco de dados de forma assíncrona
  if (admissionsToFix.length > 0) {
    console.log(`Corrigindo ${admissionsToFix.length} inconsistências de status/leito na listagem...`);
    for (const adm of admissionsToFix) {
      supabase.from('admissions').update({
        is_active: false,
        outcome_date: adm.outcome_date,
        is_vm: false
      }).eq('id', adm.id).then(() => {
        // Se foi inativado por duplicidade de leito e não tem evolução de desfecho, cria uma
        const hasOutcomeEvo = evolutions?.some(e => e.admission_id === adm.id && e.desfecho_plantao && !['CONTINUANTE', 'Nenhum', 'Em Unidade'].includes(e.desfecho_plantao));
        if (!hasOutcomeEvo) {
          saveEvolution({
            admission_id: adm.id,
            posto: adm.posto,
            turno: 'Extraordinário',
            desfecho_plantao: 'Alta',
            created_at: adm.outcome_date,
            medico: 'SISTEMA',
            enfermeiro: 'SISTEMA (Correção Leito)',
            is_vm: false,
            modo_vm: null,
            nivel_independencia: 'N/I',
            ritmo_cardiaco: 'N/I',
            hemodinamica: 'N/I',
            padrao_resp: 'N/I',
            esforco_resp: 'N/I',
            ims_score: 0,
            forca_muscular: 0,
            fss_score: 0,
            is_sedated: false,
            tipo_via_aerea: null,
            outro_disp: 'Ar Ambiente',
            tqt_ar_ambiente: false,
            metas_motoras: [],
            metas_resp: [],
            condutas_motoras: [],
            condutas_resp: []
          }).catch(e => console.error("Erro ao salvar evolução de correção:", e));
        }
      }).catch(e => console.error("Erro ao corrigir inconsistência de admissão:", e));
    }
  }

  // Se solicitou apenas ativos, filtra novamente pois podemos ter inativado alguns localmente
  if (onlyActive) {
    return processedAdmissions.filter(a => a.is_active);
  }

  return processedAdmissions;
};

// AUDITORIA REFINADA: Agora usa select('*') para evitar erros de colunas faltantes e busca TODOS os pacientes.
export const fetchAuditedAdmissions = async () => {
  const fetchAll = async (queryBuilder: any) => {
    let allData: any[] = [];
    let from = 0;
    const step = 1000;
    while (true) {
      const { data, error } = await queryBuilder.range(from, from + step - 1);
      if (error || !data) break;
      allData = allData.concat(data);
      if (data.length < step) break;
      from += step;
    }
    return allData;
  };

  const admQuery = supabase
    .from('admissions')
    .select('*')
    .order('created_at', { ascending: false });
  
  const admissions = await fetchAll(admQuery);
  
  if (!admissions || admissions.length === 0) {
    return [];
  }

  // Busca a última evolução de cada paciente para determinar o status
  let evolutions: any[] = [];
  const batchSize = 100;
  for (let i = 0; i < admissions.length; i += batchSize) {
    const batchIds = admissions.slice(i, i + batchSize).map(a => a.id);
    const batchQuery = supabase
      .from('evolutions')
      .select('admission_id, desfecho_plantao, created_at')
      .in('admission_id', batchIds)
      .order('created_at', { ascending: false });
    
    const batchData = await fetchAll(batchQuery);
    evolutions = evolutions.concat(batchData);
  }

  const criticalFields = ['birth_date', 'height_cm', 'diagnostico', 'ims_score', 'mrc_score', 'gender'];
  return admissions.map((adm: any) => {
    const latestEvo = evolutions?.find(e => e.admission_id === adm.id);
    const desfecho = latestEvo?.desfecho_plantao;
    let status = 'Em Unidade';
    
    if (desfecho && !['CONTINUANTE', 'Nenhum'].includes(desfecho)) {
      status = desfecho;
    } else if (adm.is_active === false) {
      status = 'Alta';
    }

    const missing = criticalFields.filter(f => {
      const val = adm[f];
      if (f === 'ims_score' || f === 'mrc_score') {
        return val === null || val === undefined || val === '';
      }
      return !val;
    });
    return { 
      ...adm, 
      missing_fields: missing,
      status
    };
  });
};

export const fetchActivePatientByBed = async (p: string, l: string) => {
  const { data } = await supabase
    .from('admissions')
    .select('*')
    .eq('posto', p)
    .eq('leito', l)
    .eq('is_active', true)
    .order('created_at', { ascending: false })
    .limit(1);
  return data?.[0] || null;
};
export const fetchStaffCatalog = async () => (await supabase.from('staff_catalog').select('*').order('name')).data || [];
export const addStaffToCatalog = async (name: string, type: string) => supabase.from('staff_catalog').insert([{ name, type }]).select();
export const removeStaffFromCatalog = async (id: number) => supabase.from('staff_catalog').delete().eq('id', id);
export const fetchConducts = async () => (await supabase.from('conducts').select('*').order('name')).data || [];
export const addConduct = async (name: string, type: string) => supabase.from('conducts').insert([{ name, type }]).select();
export const deleteConduct = async (id: number) => supabase.from('conducts').delete().eq('id', id);
export const fetchGoals = async () => (await supabase.from('goals').select('*').order('name')).data || [];
export const addGoal = async (name: string, type: string) => supabase.from('goals').insert([{ name, type }]).select();
export const deleteGoal = async (id: number) => supabase.from('goals').delete().eq('id', id);

export const saveEvolution = async (d: any) => {
  const { data, error } = await supabase.from('evolutions').insert([d]).select();
  if (error) {
    console.error("Erro Supabase Insert:", error);
    throw error;
  }
  return data;
};

export const fetchLastEvolution = async (id: string) => {
  const { data, error } = await supabase
    .from('evolutions')
    .select('*')
    .eq('admission_id', id)
    .order('created_at', { ascending: false })
    .limit(1);
  
  if (error || !data || data.length === 0) return null;
  return data[0];
};

export const fetchLatestPostoEvolutions = async (posto: string) => {
  // 1. Busca as admissões ativas primeiro e o histórico recente do posto
  const { data: admissions } = await supabase
    .from('admissions')
    .select('*')
    .eq('posto', posto)
    .order('is_active', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(200);

  if (!admissions || admissions.length === 0) return [];

  // 2. Busca todas as evoluções dessas admissões de uma vez para otimizar
  const admissionIds = admissions.map(a => a.id);
  const { data: allEvos } = await supabase
    .from('evolutions')
    .select('*')
    .in('admission_id', admissionIds)
    .order('created_at', { ascending: false });

  const evosByAdmission = new Map<string, any[]>();
  (allEvos || []).forEach(evo => {
    if (!evosByAdmission.has(evo.admission_id)) {
      evosByAdmission.set(evo.admission_id, []);
    }
    evosByAdmission.get(evo.admission_id)?.push(evo);
  });

  // 3. Processa os resultados
  return admissions.map(adm => {
    const pEvos = evosByAdmission.get(adm.id) || [];
    // Pega a evolução mais recente
    const latestEvo = pEvos[0] || null;

    return {
      admission: adm,
      evolution: latestEvo
    };
  });
};

export const fetchSheetConfig = async () => (await supabase.from('sheet_config').select('*').order('id')).data || [];

export const createPasswordResetRequest = async (email: string, fullName: string, newPasswordPlain: string) => {
  const { error } = await supabase
    .from('password_reset_requests')
    .insert([{ 
      email: email.trim(), 
      full_name: fullName.trim(), 
      new_password_plain: newPasswordPlain,
      status: 'pending'
    }]);

  if (error) throw error;
  return true;
};

export const fetchPasswordResetRequests = async (): Promise<PasswordResetRequest[]> => {
  const { data, error } = await supabase
    .from('password_reset_requests')
    .select('*')
    .eq('status', 'pending')
    .order('created_at', { ascending: false });
  
  if (error) return [];
  return (data || []) as PasswordResetRequest[];
};

export const approvePasswordReset = async (requestId: string, adminId: string) => {
  const { error } = await supabase.rpc('approve_password_reset', { 
    request_id: requestId, 
    admin_id: adminId 
  });
  
  if (error) {
    console.error("Erro ao aprovar redefinição:", error);
    throw new Error(error.message || 'Erro ao processar a alteração de senha no servidor.');
  }
};

export const rejectPasswordReset = async (requestId: string) => {
  const { error } = await supabase
    .from('password_reset_requests')
    .update({ status: 'rejected', resolved_at: new Date().toISOString() })
    .eq('id', requestId);
  if (error) throw error;
};

export const fetchPrivateMessages = async (userId1: string, userId2: string): Promise<PrivateMessage[]> => {
  const { data, error } = await supabase
    .from('private_messages')
    .select('*')
    .or(`and(sender_id.eq.${userId1},recipient_id.eq.${userId2}),and(sender_id.eq.${userId2},recipient_id.eq.${userId1})`)
    .order('created_at', { ascending: true });
  
  if (error) throw error;
  return (data || []) as PrivateMessage[];
};

export const sendPrivateMessage = async (senderId: string, recipientId: string, message: string, id?: string) => {
  const payload: any = { sender_id: senderId, recipient_id: recipientId, message };
  if (id) payload.id = id;
  
  const { error } = await supabase
    .from('private_messages')
    .insert([payload]);
  
  if (error) throw error;
};

export { fetchHistoricalTrends } from './historicalAnalytics';
export type { HistoricalAnalyticsResult, MonthlyTrendItem, PostoComparisonItem, YearComparisonItem } from './historicalAnalytics';
