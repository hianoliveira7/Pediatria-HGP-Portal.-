
import { Announcement, DashboardData, DutyShift, ClinicalMetrics, DetailedPatientMetric } from '../types';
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

export const toggleAnnouncementStatus = async (id: number, currentStatus: boolean) => {
  const { error } = await supabase.from('announcements').update({ active: !currentStatus }).eq('id', id);
  if (error) throw error;
};

export const fetchRealAnalytics = async (month: number, year: number) => {
  const startDate = new Date(year, month, 1).toISOString();
  const lastDayOfMonth = new Date(year, month + 1, 0); 
  const endDate = lastDayOfMonth.toISOString();

  const lookBackDate = new Date(year, month - 3, 1).toISOString();
  
  const { data: admissions, error: admError } = await supabase
    .from('admissions')
    .select('*')
    .gte('created_at', lookBackDate);

  if (admError) throw admError;

  const { data: evolutions, error: evoError } = await supabase
    .from('evolutions')
    .select('*')
    .gte('created_at', startDate)
    .lte('created_at', endDate)
    .order('created_at', { ascending: true });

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
  
  const totalAge = admissionsInMonth.reduce((acc, curr) => {
    const ageNum = parseInt(curr.age.replace(/\D/g, '')) || 0;
    return acc + ageNum;
  }, 0);
  const avgAge = admissionsInMonth.length > 0 ? (totalAge / admissionsInMonth.length).toFixed(1) : '0';

  let sumVmDays = 0;
  let countVmPatients = 0;
  let countSpontAdmission = 0;
  let countVmAdmission = 0;
  let sumTimeFirstTRE = 0;
  let countFirstTRE = 0;
  let sumTimeEarlyMob = 0;
  let countEarlyMob = 0;
  const riskMatrixData: { mrc: number; daysVM: number; status: 'sucesso' | 'falha' }[] = [];
  let mobGreen = 0;
  let mobYellow = 0;
  let mobRed = 0;

  const extubationFailures = evolutions.filter(e => e.falha_extubacao === true).length;
  const weanSuccess = evolutions.filter(e => e.fim_vm === true && (e.motivo_fim_vm?.toLowerCase().includes('sucesso') || e.motivo_fim_vm?.toLowerCase().includes('alta'))).length;
  const tracheostomies = evolutions.filter(e => e.motivo_fim_vm === 'Traqueostomia' || e.outro_disp?.includes('TQT')).length;
  const reintubations = extubationFailures; 

  // Detailed Patient List Calculation
  const patientList: DetailedPatientMetric[] = [];

  activePatients.forEach(adm => {
    // Basic Counters
    if (adm.created_at >= startDate && adm.created_at <= endDate) {
        if (adm.is_vm) countVmAdmission++;
        else countSpontAdmission++;
    }

    const patientEvos = evolutions.filter(e => e.admission_id === adm.id);
    const admDate = new Date(adm.created_at);
    
    // --- Detailed Metric Calculations ---
    const isNew = adm.created_at >= startDate;
    const lastEvo = patientEvos.length > 0 ? patientEvos[patientEvos.length - 1] : null;
    
    // Days in Hospital
    const endDateCalcForStay = lastEvo ? new Date(lastEvo.created_at) : new Date();
    const daysStay = Math.ceil(Math.abs(endDateCalcForStay.getTime() - admDate.getTime()) / (1000 * 60 * 60 * 24));

    // Days in VM
    let daysVM = 0;
    if (adm.is_vm && adm.data_intubacao) {
      const intubationDate = new Date(adm.data_intubacao);
      const endVmEvent = patientEvos.find(e => e.fim_vm === true);
      const endDateCalcVM = endVmEvent ? new Date(endVmEvent.created_at) : (new Date() < lastDayOfMonth ? new Date() : lastDayOfMonth);
      daysVM = Math.ceil(Math.abs(endDateCalcVM.getTime() - intubationDate.getTime()) / (1000 * 60 * 60 * 24));
      if (daysVM < 0) daysVM = 0;
    }

    // Days to Mob
    let daysToMob = -1;
    const firstMobEvo = patientEvos.find(e => {
        const score = typeof e.ims_score === 'number' ? e.ims_score : parseInt(e.ims_score || '0');
        return score > 0;
    });
    if (firstMobEvo) {
        const mobDate = new Date(firstMobEvo.created_at);
        daysToMob = Math.ceil((mobDate.getTime() - admDate.getTime()) / (1000 * 60 * 60 * 24));
        if (daysToMob < 0) daysToMob = 0;
        sumTimeEarlyMob += daysToMob;
        countEarlyMob++;
    }

    // Flags
    const hasFailedExt = patientEvos.some(e => e.falha_extubacao === true);
    const hasAccidental = patientEvos.some(e => e.houve_aspiracao === true); // Using aspiracao as accidental based on form logic in EvolutionView
    
    // Days to first TRE
    let daysToFirstTRE: number | null = null;
    if (adm.is_vm && adm.data_intubacao) {
        const intubationDate = new Date(adm.data_intubacao);
        const firstTreEvent = patientEvos.find(e => e.tre_elegivel === true);
        if (firstTreEvent) {
            const treDate = firstTreEvent.data_tre ? new Date(firstTreEvent.data_tre) : new Date(firstTreEvent.created_at);
            daysToFirstTRE = Math.ceil((treDate.getTime() - intubationDate.getTime()) / (1000 * 60 * 60 * 24));
            if (daysToFirstTRE >= 0) {
               sumTimeFirstTRE += daysToFirstTRE;
               countFirstTRE++;
            }
        }
    }

    // Scores
    const admMRC = typeof adm.mrc_score === 'number' ? adm.mrc_score : parseFloat(adm.mrc_score || '0');
    const lastMRC = lastEvo ? (typeof lastEvo.forca_muscular === 'number' ? lastEvo.forca_muscular : parseFloat(lastEvo.forca_muscular || '0')) : admMRC;
    const admIMS = typeof adm.ims_score === 'number' ? adm.ims_score : parseFloat(adm.ims_score || '0');
    const lastIMS = lastEvo ? (typeof lastEvo.ims_score === 'number' ? lastEvo.ims_score : parseFloat(lastEvo.ims_score || '0')) : admIMS;

    // Populate List
    // Fix: Using admissionFSS and lastFSS instead of admissionIMS and lastIMS as per interface definition
    patientList.push({
        id: adm.id,
        name: adm.patient_name,
        type: isNew ? 'admissao' : 'remanescente',
        age: adm.age,
        gender: adm.gender,
        diagnosis: adm.diagnostico || 'Não informado',
        daysInHospital: daysStay,
        daysInVM: daysVM,
        daysToMob: daysToMob,
        admissionMRC: admMRC,
        lastMRC: lastMRC,
        admissionFSS: admIMS,
        lastFSS: lastIMS,
        independence: lastEvo?.nivel_independencia || 'N/A',
        hemodynamics: lastEvo?.hemodinamica || 'N/A',
        failedExtubation: hasFailedExt,
        accidentalExtubation: hasAccidental,
        daysToFirstTRE: daysToFirstTRE,
        alerts: { longestStay: false, longestVM: false, slowestMob: false } // Calculated after loop
    });

    // --- End Detailed Metrics ---

    // Aggregate Calculations (Existing Logic)
    if (patientEvos.length > 0) {
      if (lastEvo) {
        const ims = typeof lastEvo.ims_score === 'number' ? lastEvo.ims_score : parseInt(lastEvo.ims_score || '0');
        if (ims > 0) mobGreen++; 
        else {
          if (lastEvo.is_sedated || lastEvo.hemodinamica === 'INSTÁVEL') mobYellow++;
          else mobRed++;
        }
      }
    }

    if (daysVM > 0) {
      sumVmDays += daysVM;
      countVmPatients++;
    }

    if (adm.is_vm && adm.data_intubacao) {
      const endVmEvent = patientEvos.find(e => e.fim_vm === true);
      const diffDaysVM = daysVM; // Reuse calculated

      if (endVmEvent) {
         const mrc = typeof endVmEvent.forca_muscular === 'number' ? endVmEvent.forca_muscular : parseInt(endVmEvent.forca_muscular || '0');
         if (mrc > 0) {
             const status = endVmEvent.falha_extubacao ? 'falha' : 'sucesso';
             riskMatrixData.push({ mrc: mrc, daysVM: diffDaysVM, status: status });
         }
      }
    }
  });

  // Calculate Alerts
  if (patientList.length > 0) {
      const maxStay = Math.max(...patientList.map(p => p.daysInHospital));
      const maxVM = Math.max(...patientList.map(p => p.daysInVM));
      const maxMob = Math.max(...patientList.map(p => p.daysToMob));

      patientList.forEach(p => {
          if (p.daysInHospital === maxStay && maxStay > 0) p.alerts.longestStay = true;
          if (p.daysInVM === maxVM && maxVM > 0) p.alerts.longestVM = true;
          if (p.daysToMob === maxMob && maxMob > 0) p.alerts.slowestMob = true;
      });
  }

  const avgVMTime = countVmPatients > 0 ? (sumVmDays / countVmPatients).toFixed(1) : '0';
  const avgTimeFirstTRE = countFirstTRE > 0 ? (sumTimeFirstTRE / countFirstTRE).toFixed(1) : '0';
  const avgTimeEarlyMob = countEarlyMob > 0 ? (sumTimeEarlyMob / countEarlyMob).toFixed(1) : '0';

  const vmPatientsActive = activePatients.filter(a => a.is_vm);
  const vmMale = vmPatientsActive.filter(a => a.gender === 'M').length;
  const vmFemale = vmPatientsActive.filter(a => a.gender === 'F').length;
  
  const totalVMAge = vmPatientsActive.reduce((acc, curr) => {
    const ageNum = parseInt(curr.age.replace(/\D/g, '')) || 0;
    return acc + ageNum;
  }, 0);
  const avgVMAge = vmPatientsActive.length > 0 ? (totalVMAge / vmPatientsActive.length).toFixed(1) : '0';

  const vmDeaths = evolutions.filter(e => e.is_vm === true && e.desfecho_plantao === 'Óbito').length;
  const vmMortality = countVmPatients > 0 ? ((vmDeaths / countVmPatients) * 100).toFixed(1) : '0';

  let sumAdmMRC = 0, sumLastMRC = 0, countMRC = 0;
  let sumAdmIMS = 0, sumLastIMS = 0, countIMS = 0;

  activePatients.forEach(adm => {
    const patientEvos = evolutions.filter(e => e.admission_id === adm.id);
    if (patientEvos.length > 0) {
      const lastEvo = patientEvos[patientEvos.length - 1]; 

      const admMrcVal = typeof adm.mrc_score === 'number' ? adm.mrc_score : parseFloat(adm.mrc_score || '0');
      const lastMrcVal = typeof lastEvo.forca_muscular === 'number' ? lastEvo.forca_muscular : parseFloat(lastEvo.forca_muscular || '0');

      if (!isNaN(admMrcVal) && !isNaN(lastMrcVal) && lastMrcVal > 0) {
         sumAdmMRC += admMrcVal;
         sumLastMRC += lastMrcVal;
         countMRC++;
      }

      const admImsVal = typeof adm.ims_score === 'number' ? adm.ims_score : parseFloat(adm.ims_score || '0');
      const lastImsVal = typeof lastEvo.ims_score === 'number' ? lastEvo.ims_score : parseFloat(lastEvo.ims_score || '0');

      if (!isNaN(admImsVal) && !isNaN(lastImsVal)) {
         sumAdmIMS += admImsVal;
         sumLastIMS += lastImsVal;
         countIMS++;
      }
    }
  });

  const mrcData = {
    admission: countMRC > 0 ? (sumAdmMRC / countMRC).toFixed(1) : '0',
    outcome: countMRC > 0 ? (sumLastMRC / countMRC).toFixed(1) : '0',
    gain: countMRC > 0 && sumAdmMRC > 0 ? (((sumLastMRC - sumAdmMRC) / sumAdmMRC) * 100).toFixed(1) : '0'
  };

  const imsData = {
    admission: countIMS > 0 ? (sumAdmIMS / countIMS).toFixed(1) : '0',
    outcome: countIMS > 0 ? (sumLastIMS / countIMS).toFixed(1) : '0',
    gain: countIMS > 0 && sumAdmIMS > 0 ? (((sumLastIMS - sumAdmIMS) / sumAdmIMS) * 100).toFixed(1) : '0'
  };

  // Mocking comparison data for now since we focus on one month
  const comparisonData = {
      admissionsHistory: [10, 12, 8, 15, 14, totalAdmissionsMonth], // Mock + Current
      vmTimeHistory: [5.2, 4.8, 6.1, 5.5, 4.9, parseFloat(avgVMTime)] // Mock + Current
  };

  return {
    block1: { total: totalAdmissionsMonth, male, female, avgAge },
    block2: {
      inVM: countVmPatients,
      spont: countSpontAdmission,
      avgTime: avgVMTime,
      avgTimeFirstTRE: avgTimeFirstTRE,
      successWean: weanSuccess,
      failures: extubationFailures,
      tqt: tracheostomies,
      reintubations: reintubations
    },
    block3: { male: vmMale, female: vmFemale, avgAge: avgVMAge, mortality: vmMortality },
    block4: mrcData,
    block5: imsData,
    mobilizationLighthouse: {
      green: mobGreen,
      yellow: mobYellow,
      red: mobRed
    },
    avgTimeEarlyMobility: avgTimeEarlyMob,
    extubationRiskMatrix: riskMatrixData,
    patientList: patientList,
    comparison: comparisonData
  };
};

export const fetchDashboardData = async (): Promise<DashboardData | null> => {
  try {
    const { data, error } = await supabase.from('unit_stats').select('*').single();
    if (error) throw error;
    
    const mockClinical: ClinicalMetrics = {
      admissionsVM: [],
      avgTimeFirstTRE: 0,
      totalExtubations: 0,
      weaningSuccess: 0,
      deaths: 0,
      autoExtubations: 0,
      reintubations: 0,
      genderDist: { male: 0, female: 0 },
      avgAge: 0,
      avgVMTime: [],
      traqueostomies: [],
      successRate: 0,
      reintubationRate: 0,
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
      protocols: [],
      mobilizationLighthouse: { green: 5, yellow: 2, red: 1 },
      avgTimeEarlyMobility: '2.5',
      extubationRiskMatrix: []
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

// ... Rest of the file remains unchanged ...
export const fetchActivePatientByBed = async (posto: string, leito: string) => {
  const { data: admissions, error } = await supabase
    .from('admissions')
    .select('*')
    .eq('posto', posto)
    .eq('leito', leito)
    .order('created_at', { ascending: false })
    .limit(1);

  if (error) {
    console.error('Error fetching patient by bed:', error);
    return null;
  }
  
  if (!admissions || admissions.length === 0) return null;
  
  const admission = admissions[0];
  
  // Check if patient is discharged
  const { data: evos } = await supabase
    .from('evolutions')
    .select('desfecho_plantao')
    .eq('admission_id', admission.id)
    .order('created_at', { ascending: false })
    .limit(1);
    
  if (evos && evos.length > 0) {
    const status = evos[0].desfecho_plantao;
    if (status && status !== 'Nenhum' && status !== 'CONTINUANTE') {
      return null; // Patient discharged
    }
  }

  return admission;
};

export const fetchStaffCatalog = async () => {
  const { data, error } = await supabase.from('staff_catalog').select('*').order('name');
  if (error) {
      console.warn("staff_catalog fetch error (might not exist yet):", error.message);
      return [];
  }
  return data;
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
  if (error) {
      console.warn("conducts fetch error (might not exist yet):", error.message);
      return [];
  }
  return data;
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
  const { data, error } = await supabase
    .from('evolutions')
    .select('*')
    .eq('admission_id', admissionId)
    .order('created_at', { ascending: false })
    .limit(1)
    .single();

  if (error) {
     if (error.code === 'PGRST116') return null; // Not found
     console.error("Error fetching last evolution:", error);
     return null;
  }
  return data;
};

export const fetchSheetConfig = async () => {
    const { data, error } = await supabase.from('sheet_config').select('*').order('id');
    if (error) return [];
    return data;
};
