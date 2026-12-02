import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'sonner';
import { saveAdmission, fetchAdmissions, updateAdmission, findExistingPatient, deleteAdmission, saveEvolution, fetchActivePatientByBed } from '../services/api';
import { UserProfile } from '../types';

interface Props {
  onBack: () => void;
  userRole?: 'admin' | 'user';
  currentUser?: UserProfile | null;
  url?: string;
  initialTab?: 'form' | 'search';
  onTabChange?: (tab: 'form' | 'search') => void;
}

const PEDIATRIC_HEIGHT_WEIGHT = [
  { h: 45, w: 2.5 }, { h: 50, w: 3.4 }, { h: 55, w: 4.5 }, { h: 60, w: 5.5 },
  { h: 65, w: 7.0 }, { h: 70, w: 8.5 }, { h: 75, w: 9.5 }, { h: 80, w: 10.5 },
  { h: 85, w: 12.0 }, { h: 90, w: 13.0 }, { h: 95, w: 14.5 }, { h: 100, w: 16.0 },
  { h: 105, w: 17.5 }, { h: 110, w: 19.0 }, { h: 115, w: 21.0 }, { h: 120, w: 23.5 },
  { h: 125, w: 26.0 }, { h: 130, w: 29.0 }, { h: 135, w: 32.5 }, { h: 140, w: 36.5 },
  { h: 145, w: 41.0 }, { h: 150, w: 45.0 }, { h: 155, w: 50.0 }, { h: 160, w: 55.0 }
];

const getIdealWeight = (heightCm: number, gender: string): number | null => {
  if (!heightCm || heightCm < 45) return null;
  if (heightCm <= 160) {
    let lower = PEDIATRIC_HEIGHT_WEIGHT[0];
    let upper = PEDIATRIC_HEIGHT_WEIGHT[PEDIATRIC_HEIGHT_WEIGHT.length - 1];
    for (let i = 0; i < PEDIATRIC_HEIGHT_WEIGHT.length - 1; i++) {
      if (heightCm >= PEDIATRIC_HEIGHT_WEIGHT[i].h && heightCm <= PEDIATRIC_HEIGHT_WEIGHT[i + 1].h) {
        lower = PEDIATRIC_HEIGHT_WEIGHT[i];
        upper = PEDIATRIC_HEIGHT_WEIGHT[i + 1];
        break;
      }
    }
    if (lower.h === upper.h) return lower.w;
    const weight = lower.w + (heightCm - lower.h) * (upper.w - lower.w) / (upper.h - lower.h);
    return parseFloat(weight.toFixed(1));
  }
  const baseWeight = gender === 'M' ? 50 : 45.5;
  const weight = baseWeight + 0.91 * (heightCm - 152.4);
  return parseFloat(weight.toFixed(1));
};

const calculateAgeString = (birthDate: string): string => {
  if (!birthDate) return '';
  const birth = new Date(birthDate);
  const today = new Date();
  
  let years = today.getFullYear() - birth.getFullYear();
  let months = today.getMonth() - birth.getMonth();
  let days = today.getDate() - birth.getDate();

  if (days < 0) {
    months -= 1;
    days += new Date(today.getFullYear(), today.getMonth(), 0).getDate();
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  if (years > 0) return `${years}a ${months}m`;
  if (months > 0) return `${months}m ${days}d`;
  return `${days} dias`;
};

const IMS_LABELS: Record<number, string> = {
  0: 'Nada (Leito)',
  1: 'Sentado no leito / Exercícios no leito',
  2: 'Transferência passiva p/ poltrona',
  3: 'Sentado à beira do leito',
  4: 'Ortostatismo',
  5: 'Transferência leito p/ poltrona (ativo)',
  6: 'Marcha estacionária',
  7: 'Deambulação c/ auxílio (2+ pessoas)',
  8: 'Deambulação c/ auxílio de dispositivo',
  9: 'Deambulação c/ auxílio (1 pessoa)',
  10: 'Deambulação independente'
};

const AdmissionsView: React.FC<Props> = ({ onBack, userRole, currentUser, initialTab, onTabChange }) => {
  const [activeTab, setActiveTab] = useState<'form' | 'search'>(initialTab || 'form');

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  const changeTab = (tab: 'form' | 'search') => {
    setActiveTab(tab);
    if (onTabChange) {
      onTabChange(tab);
    }
  };
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  
  const [searchQuery, setSearchQuery] = useState('');
  const [searchPosto, setSearchPosto] = useState('todos');
  const [searchLeito, setSearchLeito] = useState('todos');
  const [searchStatus, setSearchStatus] = useState<'ativos' | 'todos'>('ativos');
  const [admissionsList, setAdmissionsList] = useState<any[]>([]);
  const [isLoadingList, setIsLoadingList] = useState(false);
  const [isOutcomeModalOpen, setIsOutcomeModalOpen] = useState(false);
  const [outcomePatient, setOutcomePatient] = useState<any | null>(null);
  const [selectedOutcome, setSelectedOutcome] = useState<string | null>(null);
  const getLocalDateInputValue = () => {
    const now = new Date();
    const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
    return local.toISOString().split('T')[0];
  };

  const toSafeOutcomeIso = (dateStr?: string, endOfDay = false): string => {
    const now = new Date();
    if (!dateStr || !dateStr.trim()) return now.toISOString();
    const trimmed = dateStr.trim();
    if (trimmed.includes('T')) {
      const parsed = new Date(trimmed);
      return Number.isNaN(parsed.getTime()) ? now.toISOString() : parsed.toISOString();
    }
    const todayLocal = getLocalDateInputValue();
    if (endOfDay && trimmed === todayLocal) {
      return now.toISOString();
    }
    const parsed = new Date(`${trimmed}T${endOfDay ? '23:59:59' : '12:00:00'}`);
    return Number.isNaN(parsed.getTime()) ? now.toISOString() : parsed.toISOString();
  };

  const extractReadableError = (err: unknown, fallback: string): string => {
    const raw = err instanceof Error ? err.message : String(err || '');
    if (!raw) return fallback;
    try {
      const parsed = JSON.parse(raw);
      if (parsed?.error) {
        const ctx = parsed.operationType && parsed.path ? ` [${parsed.operationType}: ${parsed.path}]` : '';
        return `${String(parsed.error)}${ctx}`;
      }
    } catch {
      // Not JSON
    }
    return raw;
  };

  const [outcomeDate, setOutcomeDate] = useState(getLocalDateInputValue);
  const [isUpdatingOutcome, setIsUpdatingOutcome] = useState(false);

  const handleOutcomeUpdate = async (outcome: string, date?: string) => {
    if (!outcomePatient || isUpdatingOutcome) return;
    setIsUpdatingOutcome(true);
    try {
      const isActive = outcome === 'CONTINUANTE' || outcome === 'Em Unidade';
      const updatePayload: any = { 
        is_active: isActive
      };
      
      if (!isActive) {
        updatePayload.outcome_date = toSafeOutcomeIso(date, true);
        updatePayload.is_vm = false;
      } else {
        updatePayload.outcome_date = null;
      }

      await updateAdmission(outcomePatient.id, updatePayload);
      
      let evolutionCreatedAt = updatePayload.outcome_date || toSafeOutcomeIso(date, false);
      if (isActive) {
        const prevOutcomeMs = outcomePatient.outcome_date ? new Date(outcomePatient.outcome_date).getTime() : 0;
        const targetMs = Number.isFinite(prevOutcomeMs) ? Math.max(Date.now(), prevOutcomeMs + 1000) : Date.now();
        evolutionCreatedAt = new Date(targetMs).toISOString();
      }
      
      await saveEvolution({
        admission_id: String(outcomePatient.id),
        posto: outcomePatient.posto != null ? String(outcomePatient.posto).slice(0, 20) : null,
        leito: outcomePatient.leito != null ? String(outcomePatient.leito).slice(0, 20) : null,
        turno: 'Extraordinário',
        desfecho_plantao: String(outcome).slice(0, 100),
        created_at: evolutionCreatedAt,
        medico: (currentUser?.full_name || 'SISTEMA').slice(0, 150),
        enfermeiro: 'SISTEMA',
        is_vm: isActive ? Boolean(outcomePatient.is_vm) : false,
        modo_vm: isActive && outcomePatient.modo_ventilatorio ? String(outcomePatient.modo_ventilatorio).slice(0, 80) : null,
        nivel_independencia: 'N/I',
        ritmo_cardiaco: 'N/I',
        hemodinamica: 'N/I',
        padrao_resp: 'N/I',
        esforco_resp: 'N/I',
        ims_score: 0,
        forca_muscular: 0,
        fss_score: 0,
        is_sedated: false,
        tipo_via_aerea: (isActive && outcomePatient.is_vm) ? 'TOT' : null,
        outro_disp: (isActive && outcomePatient.is_vm) ? null : 'Ar Ambiente',
        tqt_ar_ambiente: false,
        metas_motoras: [],
        metas_resp: [],
        condutas_motoras: [],
        condutas_resp: []
      });

      toast.success(isActive ? 'Paciente reativado!' : 'Desfecho registrado com sucesso!');
      setIsOutcomeModalOpen(false);
      setOutcomePatient(null);
      setSelectedOutcome(null);
      setOutcomeDate(getLocalDateInputValue());
      loadAdmissions();
    } catch (err) {
      console.error('Erro ao atualizar desfecho:', err);
      const detail = extractReadableError(err, 'Verifique sua conexão e tente novamente.');
      toast.error(`Erro ao atualizar desfecho: ${detail}`);
    } finally {
      setIsUpdatingOutcome(false);
    }
  };
  const [selectedPatient, setSelectedPatient] = useState<any | null>(null);

  const [patientName, setPatientName] = useState('');
  const [isUnidentified, setIsUnidentified] = useState(false);
  const [posto, setPosto] = useState('');
  const [leito, setLeito] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [height, setHeight] = useState('');
  const [gender, setGender] = useState('');
  const [imsScore, setImsScore] = useState('');
  const [mrcScore, setMrcScore] = useState('');
  const [isVM, setIsVM] = useState<boolean | null>(null);
  const [tipoViaAerea, setTipoViaAerea] = useState<'TOT' | 'TQT' | ''>('');
  const [modoVentilatorio, setModoVentilatorio] = useState('');
  const [dataIntubacao, setDataIntubacao] = useState('');
  const [rimaLabial, setRimaLabial] = useState('');
  const [ettNumber, setEttNumber] = useState('');
  const [hasCuff, setHasCuff] = useState<boolean | null>(null);
  const [hasOtherDevice, setHasOtherDevice] = useState<boolean | null>(null);
  const [outroDispositivo, setOutroDispositivo] = useState('');
  const [diagnostico, setDiagnostico] = useState('');
  const [comorbidades, setComorbidades] = useState('');
  const [isCheckingDuplicate, setIsCheckingDuplicate] = useState(false);
  const [lastChecked, setLastChecked] = useState<{name: string, birth: string} | null>(null);
  const [isOldAdmission, setIsOldAdmission] = useState(false);
  const [manualAdmissionDate, setManualAdmissionDate] = useState('');

  const calculatedAge = useMemo(() => calculateAgeString(birthDate), [birthDate]);

  const calculationResults = useMemo(() => {
    const h = parseFloat(height);
    const idealW = getIdealWeight(h, gender);
    if (!idealW) return null;
    return {
      idealWeight: idealW,
      ml6: Math.round(idealW * 6),
      ml7: Math.round(idealW * 7),
      ml8: Math.round(idealW * 8)
    };
  }, [height, gender]);

  useEffect(() => {
    if (!editingId) setLeito('');
  }, [posto]);

  useEffect(() => {
    if (activeTab === 'search') loadAdmissions();
  }, [activeTab, searchQuery, searchPosto, searchLeito, searchStatus]);

  useEffect(() => {
    const checkDuplicate = async () => {
      if (editingId || !patientName || !birthDate || isCheckingDuplicate) return;
      
      // Evita checar o mesmo paciente repetidamente
      if (lastChecked?.name === patientName && lastChecked?.birth === birthDate) return;

      setIsCheckingDuplicate(true);
      try {
        const existing = await findExistingPatient(patientName, birthDate);
        if (existing) {
          const confirm = window.confirm(`O paciente "${existing.patient_name}" com data de nascimento ${new Date(existing.birth_date).toLocaleDateString('pt-BR', { timeZone: 'UTC' })} já possui registro no setor. Deseja carregar os dados anteriores para edição?`);
          if (confirm) {
            handleEditPatient(existing);
          }
        }
        setLastChecked({ name: patientName, birth: birthDate });
      } catch (err) {
        console.error("Erro ao checar duplicidade:", err);
      } finally {
        setIsCheckingDuplicate(false);
      }
    };

    const timer = setTimeout(() => {
      if (patientName.length > 3 && birthDate) {
        checkDuplicate();
      }
    }, 1000);

    return () => clearTimeout(timer);
  }, [patientName, birthDate, editingId]);

  const loadAdmissions = async () => {
    setIsLoadingList(true);
    try {
      const data = await fetchAdmissions(searchQuery, searchPosto, searchStatus === 'ativos', searchLeito);
      setAdmissionsList(data || []);
    } catch (err) {
      console.error("Erro ao buscar admissões:", err);
    } finally {
      setIsLoadingList(false);
    }
  };

  const handleDeleteAdmission = async (id: string, name: string) => {
    if (!window.confirm(`Tem certeza que deseja excluir permanentemente o registro de "${name}"? Esta ação não pode ser desfeita.`)) return;
    
    try {
      const { error } = await deleteAdmission(id);
      if (error) throw error;
      toast.success("Paciente excluído com sucesso.");
      loadAdmissions();
    } catch (err) {
      console.error("Erro ao excluir paciente:", err);
      toast.error("Erro ao excluir paciente.");
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setPatientName('');
    setIsUnidentified(false);
    setPosto('');
    setLeito('');
    setBirthDate('');
    setHeight('');
    setGender('');
    setImsScore('');
    setMrcScore('');
    setIsVM(null);
    setTipoViaAerea('');
    setModoVentilatorio('');
    setDataIntubacao('');
    setRimaLabial('');
    setEttNumber('');
    setHasCuff(null);
    setHasOtherDevice(null);
    setOutroDispositivo('');
    setDiagnostico('');
    setComorbidades('');
    setErrorMsg(null);
    setIsOldAdmission(false);
    setManualAdmissionDate('');
  };

  const handleEditPatient = (patient: any) => {
      if (patient.is_active === false) {
          toast.warning("Este paciente possui um desfecho designado (Alta/Óbito/Evasão) e não pode mais ser editado.");
          return;
      }
      setEditingId(patient.id);
      setIsUnidentified(patient.patient_name === 'Não identificado');
      setPatientName(patient.patient_name);
      setPosto(patient.posto);
      setLeito(patient.leito);
      setBirthDate(patient.birth_date || '');
      setHeight(String(patient.height_cm));
      setGender(patient.gender);
      setImsScore(String(patient.ims_score !== undefined ? patient.ims_score : (patient.fss_score || '')));
      setMrcScore(String(patient.mrc_score || ''));
      setIsVM(patient.is_vm);
      
      if (patient.is_vm) {
          // Tenta inferir se era TOT ou TQT baseado na rima
          setTipoViaAerea(patient.rima_labial ? 'TOT' : 'TQT');
          setModoVentilatorio(patient.modo_ventilatorio || '');
          setDataIntubacao(patient.data_intubacao || '');
          setRimaLabial(String(patient.rima_labial || ''));
          setEttNumber(String(patient.ett_number || ''));
          setHasCuff(patient.has_cuff);
          setHasOtherDevice(null);
      } else {
          setTipoViaAerea('');
          setModoVentilatorio('');
          setDataIntubacao('');
          setRimaLabial('');
          setEttNumber('');
          setHasCuff(null);
          if (patient.other_device && patient.other_device !== 'Ar Ambiente') {
              setHasOtherDevice(true);
              setOutroDispositivo(patient.other_device);
          } else {
              setHasOtherDevice(false);
              setOutroDispositivo('');
          }
      }

      setDiagnostico(patient.diagnostico || '');
      setComorbidades(patient.comorbidades || '');
      
      if (patient.created_at) {
          setManualAdmissionDate(new Date(patient.created_at).toISOString().split('T')[0]);
      }

      setSelectedPatient(null);
      changeTab('form');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMsg(null);

    // Verificação de duplicidade antes de salvar novo registro
    if (!editingId) {
      // 1. Verificar se o leito já está ocupado por um paciente ativo
      try {
        const occupied = await fetchActivePatientByBed(posto, leito);
        if (occupied) {
          const confirmOutcome = window.confirm(`BLOQUEIO DE ADMISSÃO: O leito ${leito} (Posto ${posto}) já está ocupado por ${occupied.patient_name}. \n\nNão é permitido admitir um novo paciente sem antes registrar o desfecho do paciente anterior. \n\nDeseja registrar o desfecho de ${occupied.patient_name} agora?`);
          if (confirmOutcome) {
            setOutcomePatient(occupied);
            setIsOutcomeModalOpen(true);
          }
          setIsSubmitting(false);
          return;
        }
      } catch (err) {
        console.error("Erro ao verificar ocupação do leito:", err);
      }

      if (!isUnidentified) {
        const existing = await findExistingPatient(patientName, birthDate);
        if (existing) {
          const confirm = window.confirm(`O paciente "${existing.patient_name}" já possui registro. Deseja atualizar o registro existente em vez de criar um novo?`);
          if (confirm) {
            handleEditPatient(existing);
            setIsSubmitting(false);
            return;
          }
        }
      }
    }

    // Validação de Ano para IOT
    if (isVM && dataIntubacao) {
      const selectedYear = new Date(dataIntubacao + 'T00:00:00').getFullYear();
      const currentYear = new Date().getFullYear();
      if (selectedYear !== currentYear) {
        const confirmYear = window.confirm(`Atenção: O ano da Data de IOT (${selectedYear}) é diferente do ano atual (${currentYear}). Tem certeza que deseja continuar?`);
        if (!confirmYear) {
          setIsSubmitting(false);
          return;
        }
      }
    }

    const parsedHeight = parseFloat(height) || 0;
    const parsedIms = parseInt(imsScore) || 0;
    const parsedMrc = parseInt(mrcScore) || 0;
    const parsedRima = parseFloat(rimaLabial) || null;
    const parsedEtt = parseFloat(ettNumber) || null;

    const admissionPayload: Record<string, any> = {
      patient_name: isUnidentified ? "Não identificado" : patientName,
      posto,
      leito,
      birth_date: isUnidentified ? null : birthDate,
      age: isUnidentified ? "Não identificado" : calculatedAge,
      height_cm: parsedHeight,
      gender,
      ims_score: parsedIms,
      mrc_score: parsedMrc,
      is_vm: isVM,
      modo_ventilatorio: isVM ? modoVentilatorio : null,
      data_intubacao: isVM ? dataIntubacao : null,
      rima_labial: (isVM && tipoViaAerea === 'TOT') ? parsedRima : null,
      ett_number: isVM ? parsedEtt : null,
      has_cuff: isVM ? hasCuff : null,
      other_device: (!isVM && hasOtherDevice) ? outroDispositivo : (isVM ? null : 'Ar Ambiente'),
      diagnostico,
      comorbidades,
      peso_ideal_estimado: calculationResults?.idealWeight || null,
      vc_ideal_6ml: calculationResults?.ml6 || null,
      vc_ideal_7ml: calculationResults?.ml7 || null,
      vc_ideal_8ml: calculationResults?.ml8 || null,
      is_active: true,
      created_at: (isOldAdmission && manualAdmissionDate) 
        ? new Date(manualAdmissionDate + 'T12:00:00').toISOString() 
        : new Date().toISOString()
    };

    if (!editingId) {
      admissionPayload.created_by = currentUser?.id || null;
      admissionPayload.creator_name = currentUser?.full_name || 'Desconhecido';
    }

    try {
      // 1. Verificar se o leito já está ocupado por um paciente ATIVO (apenas para novas admissões)
      if (!editingId) {
        const existingActive = await fetchActivePatientByBed(posto, leito);
        
        if (existingActive) {
          // Se já existe alguém no leito, precisamos dar "Alta Administrativa" automática
          // para manter a lógica do censo correta.
          await updateAdmission(existingActive.id, {
            is_active: false,
            outcome_date: new Date().toISOString(),
            is_vm: false
          });
          
          // Cria uma evolução de fechamento para o paciente anterior
          await saveEvolution({
            admission_id: existingActive.id,
            posto: existingActive.posto,
            leito: existingActive.leito,
            turno: 'Extraordinário',
            desfecho_plantao: 'Alta',
            created_at: new Date().toISOString(),
            medico: 'SISTEMA',
            enfermeiro: 'SISTEMA (Troca de Leito)',
            is_vm: false,
            ims_score: existingActive.ims_score || 0,
            forca_muscular: existingActive.mrc_score || 0,
            fss_score: 0,
            is_sedated: false,
            tipo_via_aerea: null,
            outro_disp: 'Ar Ambiente',
            metas_motoras: [],
            metas_resp: [],
            condutas_motoras: [],
            condutas_resp: []
          });
          
          toast.info(`O paciente ${existingActive.patient_name} que ocupava o leito ${leito} recebeu alta administrativa.`);
        }
      }

      if (editingId) {
          await updateAdmission(editingId, admissionPayload);
      } else {
          await saveAdmission(admissionPayload);
      }
      
      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
        resetForm();
        onBack();
      }, 2000);
    } catch (err: any) {
      console.error("Erro Supabase:", err);
      setErrorMsg(`Erro ao salvar: ${err.message || "Tente novamente."}`);
      setIsSubmitting(false);
    }
  };

  if (success) {
    return (
      <div className="flex flex-col items-center justify-center h-full py-20 animate-fadeIn">
        <div className="w-24 h-24 bg-emerald-100 dark:bg-emerald-900/30 rounded-full flex items-center justify-center text-emerald-500 text-4xl mb-6 shadow-lg">
          <i className="fas fa-check"></i>
        </div>
        <h2 className="text-3xl font-display font-bold text-slate-800 dark:text-white mb-2">{editingId ? 'Dados Atualizados!' : 'Admissão Concluída!'}</h2>
        <p className="text-slate-600 dark:text-slate-300 font-medium">Registro salvo com sucesso no banco de dados.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full animate-fadeIn">
      {selectedPatient && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6">
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md transition-opacity" onClick={() => setSelectedPatient(null)}></div>
          <div className="relative bg-white dark:bg-slate-800 w-full max-w-2xl max-h-[85vh] flex flex-col rounded-[2.5rem] shadow-2xl animate-fadeIn border border-white/20 overflow-hidden z-10">
            <div className="shrink-0 bg-white dark:bg-slate-800 px-8 py-6 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-lg">
                  <i className="fas fa-user-injured text-xl"></i>
                </div>
                <div>
                  <h3 className="text-xl font-display font-bold text-slate-800 dark:text-white leading-tight">{selectedPatient.patient_name}</h3>
                  <p className="text-[10px] font-black uppercase text-indigo-500 dark:text-indigo-400 tracking-widest mt-1 font-sans">Detalhes da Admissão</p>
                </div>
              </div>
              <button onClick={() => setSelectedPatient(null)} className="w-10 h-10 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 flex items-center justify-center transition-all">
                <i className="fas fa-times"></i>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-8 space-y-8 bg-white dark:bg-slate-800">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700">
                  <p className="text-[9px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1 font-sans">Leito</p>
                  <p className="font-display font-bold text-slate-800 dark:text-slate-100">Posto {selectedPatient.posto} - {selectedPatient.leito}</p>
                </div>
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700">
                  <p className="text-[9px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1 font-sans">Idade</p>
                  <p className="font-display font-bold text-slate-800 dark:text-slate-100">{selectedPatient.age}</p>
                </div>
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700">
                  <p className="text-[9px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1 font-sans">Estatura</p>
                  <p className="font-display font-bold text-slate-800 dark:text-slate-100">{selectedPatient.height_cm} cm</p>
                </div>
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700">
                  <p className="text-[9px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1 font-sans">Peso Predito</p>
                  <p className="font-display font-bold text-indigo-600 dark:text-indigo-400">{selectedPatient.peso_ideal_estimado} kg</p>
                </div>
              </div>

              <div className="space-y-4">
                <h4 className="text-xs font-black text-slate-500 dark:text-slate-400 uppercase tracking-[0.2em] flex items-center gap-2 font-sans">
                  <i className="fas fa-lungs text-cyan-500"></i> Avaliação Respiratória
                </h4>
                <div className="p-6 rounded-3xl bg-cyan-50/30 dark:bg-cyan-900/10 border border-cyan-100 dark:border-cyan-800/50">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md ${selectedPatient.is_vm ? 'bg-cyan-100 text-cyan-600' : 'bg-emerald-100 text-emerald-600'}`}>
                        {selectedPatient.is_vm ? 'Ventilação Mecânica' : 'Respiração Espontânea'}
                      </span>
                      <div className="mt-3 text-slate-700 dark:text-slate-200 font-semibold space-y-1 font-sans">
                        {selectedPatient.is_vm ? (
                          <>
                            <p>Modo: {selectedPatient.modo_ventilatorio}</p>
                            <p>V. Aérea: № {selectedPatient.ett_number} {selectedPatient.rima_labial ? `| Rima: ${selectedPatient.rima_labial}cm` : ''}</p>
                          </>
                        ) : (
                          <p>Suporte: {selectedPatient.other_device}</p>
                        )}
                      </div>
                    </div>
                    {selectedPatient.peso_ideal_estimado && (
                      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-cyan-100 dark:border-cyan-800 flex flex-col justify-center text-center">
                        <p className="text-[9px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1 font-sans">VC Ideal (Protetivo)</p>
                        <div className="flex justify-around items-baseline text-slate-800 dark:text-slate-100">
                          <div><span className="text-lg font-bold text-cyan-600">{selectedPatient.vc_ideal_6ml}</span><span className="text-[8px] ml-0.5 opacity-60">mL(6)</span></div>
                          <div className="h-4 w-px bg-slate-100 dark:bg-slate-800"></div>
                          <div><span className="text-lg font-bold text-cyan-600">{selectedPatient.vc_ideal_7ml}</span><span className="text-[8px] ml-0.5 opacity-60">mL(7)</span></div>
                          <div className="h-4 w-px bg-slate-100 dark:bg-slate-800"></div>
                          <div><span className="text-lg font-bold text-cyan-600">{selectedPatient.vc_ideal_8ml}</span><span className="text-[8px] ml-0.5 opacity-60">mL(8)</span></div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-4">
                  <h4 className="text-xs font-black text-slate-500 dark:text-slate-400 uppercase tracking-[0.2em] flex items-center gap-2 font-sans">
                    <i className="fas fa-walking text-emerald-500"></i> Mobilidade (IMS)
                  </h4>
                  <div className="p-4 rounded-3xl bg-emerald-50/30 dark:bg-emerald-900/10 border border-emerald-100 dark:border-emerald-800/50">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300 font-sans">Score IMS</span>
                      <span className="text-xl font-display font-bold text-emerald-600">{(selectedPatient.ims_score !== undefined ? selectedPatient.ims_score : selectedPatient.fss_score)}/10</span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${((selectedPatient.ims_score !== undefined ? selectedPatient.ims_score : selectedPatient.fss_score) / 10) * 100}%` }}></div>
                    </div>
                  </div>
                </div>
                <div className="space-y-4">
                  <h4 className="text-xs font-black text-slate-500 dark:text-slate-400 uppercase tracking-[0.2em] flex items-center gap-2 font-sans">
                    <i className="fas fa-dumbbell text-purple-500"></i> Força Muscular
                  </h4>
                  <div className="p-4 rounded-3xl bg-purple-50/30 dark:bg-purple-900/10 border border-purple-100 dark:border-purple-800/50">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300 font-sans">MRC Score</span>
                      <span className="text-xl font-display font-bold text-purple-600">{selectedPatient.mrc_score}/60</span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div className="h-full bg-purple-500 rounded-full" style={{ width: `${(selectedPatient.mrc_score / 60) * 100}%` }}></div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-6">
                <h4 className="text-xs font-black text-slate-500 dark:text-slate-400 uppercase tracking-[0.2em] flex items-center gap-2 font-sans">
                  <i className="fas fa-history text-amber-500"></i> História Pregressa
                </h4>
                <div className="space-y-4">
                  <div className="p-5 rounded-3xl bg-amber-50/30 dark:bg-amber-900/10 border border-amber-100 dark:border-amber-800/50">
                    <p className="text-[10px] font-bold text-amber-600 dark:text-amber-500 uppercase mb-2 font-sans">Hipótese Diagnóstica</p>
                    <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed font-bold font-sans">{selectedPatient.diagnostico}</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="shrink-0 p-6 bg-slate-50 dark:bg-slate-900/50 border-t border-slate-100 dark:border-slate-700 flex justify-between items-center">
              <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase font-sans">Registrado em: {new Date(selectedPatient.created_at).toLocaleString('pt-BR')}</span>
              <div className="flex gap-3">
                  <button onClick={() => handleEditPatient(selectedPatient)} className="px-6 py-3 bg-amber-100 text-amber-700 hover:bg-amber-200 rounded-2xl font-bold text-sm shadow-sm transition-all flex items-center gap-2">
                    <i className="fas fa-edit"></i> Editar
                  </button>
                  <button onClick={() => setSelectedPatient(null)} className="px-6 py-3 bg-indigo-600 text-white rounded-2xl font-bold text-sm shadow-lg hover:bg-indigo-700 transition-all">
                    Fechar
                  </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4 px-2">
        <div className="flex items-center gap-4">
          <button 
            type="button"
            onClick={onBack}
            className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors shadow-sm"
          >
            <i className="fas fa-arrow-left"></i>
          </button>
          <div>
            <h2 className="text-3xl font-display font-bold text-slate-800 dark:text-white leading-none">
              {editingId ? 'Editar Admissão' : 'Admissão de Paciente'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-widest mt-2 font-sans">
              {editingId ? 'Atualize os dados assistenciais' : 'Gestão de Avaliações Iniciais'}
            </p>
          </div>
        </div>

        <div className="flex bg-slate-200 dark:bg-slate-800 p-1.5 rounded-2xl w-full md:w-auto self-start md:self-center shadow-inner">
          <button 
            onClick={() => { 
              if (activeTab !== 'form') {
                changeTab('form'); 
                resetForm(); 
              }
              setIsOldAdmission(false);
            }}
            className={`flex-1 md:w-40 py-2.5 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${activeTab === 'form' && !isOldAdmission ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'}`}
          >
            <i className="fas fa-plus-circle"></i> Novo Registro
          </button>
          <button 
            onClick={() => { 
              if (activeTab !== 'form') {
                changeTab('form'); 
                resetForm(); 
              }
              setIsOldAdmission(true);
            }}
            className={`flex-1 md:w-40 py-2.5 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${activeTab === 'form' && isOldAdmission ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'}`}
          >
            <i className="fas fa-history"></i> Admissão antiga
          </button>
          <button 
            onClick={() => changeTab('search')}
            className={`flex-1 md:w-40 py-2.5 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${activeTab === 'search' ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'}`}
          >
            <i className="fas fa-search"></i> Buscar
          </button>
        </div>
      </div>

      {activeTab === 'form' ? (
        <form onSubmit={handleSubmit} className="space-y-8 pb-24 font-sans">
          <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-8 border border-slate-200 dark:border-slate-700 shadow-sm">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-900/20 text-blue-500 dark:text-blue-400 flex items-center justify-center"><i className="fas fa-id-card"></i></div>
                <h3 className="font-display font-bold text-xl text-slate-800 dark:text-white">Identificação</h3>
              </div>
              {isOldAdmission && (
                <div className="flex flex-col items-end animate-fadeIn">
                  <label className="text-[9px] font-black text-amber-600 dark:text-amber-500 uppercase tracking-widest mb-1">Data de Admissão Retroativa</label>
                  <input 
                    required 
                    type="date" 
                    value={manualAdmissionDate} 
                    onChange={e => setManualAdmissionDate(e.target.value)}
                    className="px-4 py-2 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-400 font-bold text-xs outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              )}
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="lg:col-span-2 space-y-1.5">
                <div className="flex justify-between items-center">
                  <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase ml-1">Nome Completo</label>
                  <button
                    type="button"
                    onClick={() => {
                      const nu = !isUnidentified;
                      setIsUnidentified(nu);
                      if (nu) {
                        setPatientName('Não identificado');
                        setBirthDate('');
                      } else {
                        setPatientName('');
                      }
                    }}
                    className={`px-3 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all flex items-center gap-1.5 ${
                      isUnidentified 
                        ? 'bg-rose-500 text-white shadow-sm' 
                        : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600'
                    }`}
                  >
                    <i className={`fas ${isUnidentified ? 'fa-user-secret' : 'fa-user'}`}></i>
                    {isUnidentified ? 'Desconhecido' : 'Marcar Desconhecido'}
                  </button>
                </div>
                <input 
                  required 
                  value={patientName} 
                  onChange={e => setPatientName(e.target.value)} 
                  disabled={isUnidentified}
                  type="text" 
                  className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none text-slate-800 dark:text-slate-100 placeholder:text-slate-400 font-bold disabled:opacity-60" 
                  placeholder={isUnidentified ? "Não identificado" : "Nome do paciente"} 
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase ml-1">Posto</label>
                <select required value={posto} onChange={e => setPosto(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none text-slate-800 dark:text-slate-100 font-bold">
                  <option value="">Selecione...</option>
                  {['A', 'B'].map(p => (
                    <option key={p} value={p}>Posto {p}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase ml-1">Leito</label>
                <select required value={leito} onChange={e => setLeito(e.target.value)} disabled={!posto} className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none text-slate-800 dark:text-slate-100 disabled:opacity-50 font-bold">
                  <option value="">Leito</option>
                  {posto && Array.from({length: 10}, (_, i) => {
                    const start = posto === 'B' ? 11 : 1;
                    const num = String(start + i);
                    return <option key={num} value={num}>{num}</option>;
                  })}
                </select>
              </div>
              
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase ml-1">Data de Nascimento</label>
                <input 
                  required={!isUnidentified} 
                  disabled={isUnidentified}
                  type="date" 
                  value={isUnidentified ? '' : birthDate} 
                  onChange={e => setBirthDate(e.target.value)} 
                  className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none text-slate-800 dark:text-slate-100 font-bold disabled:opacity-50" 
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase ml-1">Idade (Calculada)</label>
                <input 
                  disabled={isUnidentified}
                  readOnly 
                  value={isUnidentified ? 'Não identificado' : calculatedAge} 
                  className="w-full px-4 py-3 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold disabled:opacity-50" 
                  placeholder="Auto..." 
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 uppercase ml-1">Altura Real (cm)</label>
                <input required type="number" step="0.1" value={height} onChange={e => setHeight(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-indigo-50/50 dark:bg-slate-900 border border-indigo-200 dark:border-indigo-900 focus:ring-2 focus:ring-indigo-500 outline-none font-bold text-slate-800 dark:text-slate-100" placeholder="Ex: 95" />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase ml-1">Gênero</label>
                <select required value={gender} onChange={e => setGender(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none text-slate-800 dark:text-slate-100 font-bold">
                  <option value="">Selecione...</option>
                  <option value="M">Masculino</option>
                  <option value="F">Feminino</option>
                </select>
              </div>
            </div>

            {calculationResults && (
              <div className="mt-8 p-6 bg-gradient-to-r from-indigo-500 to-blue-600 rounded-3xl text-white shadow-lg animate-fadeIn">
                <div className="flex flex-col md:flex-row items-center justify-between gap-6">
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-2xl bg-white/20 flex items-center justify-center text-3xl"><i className="fas fa-weight"></i></div>
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest opacity-80">Peso Predito (P50 Pediátrico)</p>
                      <h4 className="text-4xl font-display font-bold">{calculationResults.idealWeight} <span className="text-xl">kg</span></h4>
                    </div>
                  </div>
                  <div className="h-10 w-px bg-white/20 hidden md:block"></div>
                  <div className="grid grid-cols-3 gap-8 text-center">
                    <div><p className="text-[9px] font-bold uppercase opacity-80">6 mL/kg</p><p className="text-xl font-bold">{calculationResults.ml6}ml</p></div>
                    <div><p className="text-[9px] font-bold uppercase opacity-80">7 mL/kg</p><p className="text-xl font-bold">{calculationResults.ml7}ml</p></div>
                    <div><p className="text-[9px] font-bold uppercase opacity-80">8 mL/kg</p><p className="text-xl font-bold">{calculationResults.ml8}ml</p></div>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-8 border border-slate-200 dark:border-slate-700 shadow-sm">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 text-emerald-500 dark:text-emerald-400 flex items-center justify-center"><i className="fas fa-walking"></i></div>
              <h3 className="font-display font-bold text-xl text-slate-800 dark:text-white">Mobilidade e Força</h3>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-3">
                <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase ml-1">ICU Mobility Scale (IMS)</label>
                <select required value={imsScore} onChange={e => setImsScore(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none focus:ring-2 focus:ring-emerald-500 font-bold text-slate-800 dark:text-slate-100">
                  <option value="">Selecione o Nível IMS (0-10)</option>
                  {Object.entries(IMS_LABELS).map(([val, label]) => (
                     <option key={val} value={val}>{val} - {label}</option>
                  ))}
                </select>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 italic mt-2">Escala de mobilidade aplicada ao ambiente de terapia intensiva pediátrica.</p>
              </div>
              <div className="space-y-3">
                <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase ml-1">Força Muscular (MRC Score)</label>
                <select required value={mrcScore} onChange={e => setMrcScore(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none font-bold text-slate-800 dark:text-slate-100">
                  <option value="">MRC (0-60)</option>
                  {Array.from({ length: 13 }, (_, i) => i * 5).map(val => <option key={val} value={val}>{val} pts</option>)}
                  <option value="60">60 pts (Normal)</option>
                </select>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-8 border border-slate-200 dark:border-slate-700 shadow-sm">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-cyan-50 dark:bg-cyan-900/20 text-cyan-500 dark:text-cyan-400 flex items-center justify-center"><i className="fas fa-lungs"></i></div>
              <h3 className="font-display font-bold text-xl text-slate-800 dark:text-white">Avaliação Respiratória</h3>
            </div>
            
            <div className="space-y-8">
              <div className="space-y-4">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase block">Está em Ventilação Mecânica?</label>
                <div className="flex gap-4">
                  <button type="button" onClick={() => setIsVM(true)} className={`flex-1 py-4 rounded-2xl font-bold border-2 transition-all ${isVM === true ? 'bg-cyan-600 border-cyan-600 text-white shadow-lg' : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'}`}>SIM</button>
                  <button type="button" onClick={() => { setIsVM(false); setHasOtherDevice(null); setTipoViaAerea(''); }} className={`flex-1 py-4 rounded-2xl font-bold border-2 transition-all ${isVM === false ? 'bg-slate-800 border-slate-800 text-white' : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'}`}>NÃO</button>
                </div>
              </div>

              {isVM === true && (
                <div className="space-y-6 animate-fadeIn">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase block">Tipo de Via Aérea</label>
                  <div className="flex gap-4">
                    <button type="button" onClick={() => setTipoViaAerea('TOT')} className={`flex-1 py-4 rounded-2xl font-bold border-2 transition-all ${tipoViaAerea === 'TOT' ? 'bg-indigo-600 border-indigo-600 text-white shadow-md' : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'}`}>TOT</button>
                    <button type="button" onClick={() => setTipoViaAerea('TQT')} className={`flex-1 py-4 rounded-2xl font-bold border-2 transition-all ${tipoViaAerea === 'TQT' ? 'bg-indigo-600 border-indigo-600 text-white shadow-md' : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'}`}>TQT</button>
                  </div>

                  {tipoViaAerea !== '' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 p-8 bg-cyan-50/50 dark:bg-cyan-900/10 rounded-3xl border border-cyan-100 dark:border-cyan-800 animate-fadeIn">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-cyan-700 dark:text-cyan-400 uppercase ml-1">Modo</label>
                        <select required value={modoVentilatorio} onChange={e => setModoVentilatorio(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-white dark:bg-slate-900 border border-cyan-200 dark:border-cyan-800 outline-none font-bold text-slate-800 dark:text-slate-100">
                          <option value="">...</option>
                          <option value="PCV">PCV</option><option value="VCV">VCV</option><option value="PSV">PSV</option><option value="SIMV">SIMV</option><option value="PRVC">PRVC</option>
                        </select>
                      </div>
                      
                      <div className="space-y-1.5 relative group">
                        <label className="text-[10px] font-bold text-cyan-700 dark:text-cyan-400 uppercase ml-1 cursor-help">
                          Data IOT
                          <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-48 p-2 bg-slate-900 text-white text-[9px] font-bold rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none text-center shadow-xl z-50">
                            Data de começo de Vm no setor.
                          </span>
                        </label>
                        <input required value={dataIntubacao} onChange={e => setDataIntubacao(e.target.value)} type="date" className="w-full px-4 py-3 rounded-xl bg-white dark:bg-slate-900 border border-cyan-200 dark:border-cyan-800 outline-none text-slate-800 dark:text-slate-100" />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-cyan-700 dark:text-cyan-400 uppercase ml-1">{tipoViaAerea === 'TOT' ? '№ TOT' : '№ TQT'}</label>
                        <input required value={ettNumber} onChange={e => setEttNumber(e.target.value)} type="number" step="0.5" className="w-full px-4 py-3 rounded-xl bg-white dark:bg-slate-900 border border-cyan-200 dark:border-cyan-800 outline-none font-bold text-slate-800 dark:text-slate-100" placeholder="№" />
                      </div>

                      {tipoViaAerea === 'TOT' && (
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-bold text-cyan-700 dark:text-cyan-400 uppercase ml-1">Rima (cm)</label>
                          <input required value={rimaLabial} onChange={e => setRimaLabial(e.target.value)} type="number" step="0.5" className="w-full px-4 py-3 rounded-xl bg-white dark:bg-slate-900 border border-cyan-200 dark:border-cyan-800 outline-none font-bold text-slate-800 dark:text-slate-100" placeholder="cm" />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {isVM === false && (
                <div className="space-y-6 animate-fadeIn">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase block">Outro dispositivo de O2?</label>
                  <div className="flex gap-4">
                    <button type="button" onClick={() => setHasOtherDevice(true)} className={`flex-1 py-4 rounded-2xl font-bold border-2 transition-all ${hasOtherDevice === true ? 'bg-indigo-600 border-indigo-600 text-white shadow-md' : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'}`}>SIM</button>
                    <button type="button" onClick={() => { setHasOtherDevice(false); setOutroDispositivo(''); }} className={`flex-1 py-4 rounded-2xl font-bold border-2 transition-all ${hasOtherDevice === false ? 'bg-emerald-600 border-emerald-600 text-white shadow-md' : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'}`}>NÃO (AA)</button>
                  </div>
                  {hasOtherDevice === true && (
                    <div className="p-6 bg-indigo-50/50 dark:bg-indigo-900/10 rounded-3xl border border-indigo-100 dark:border-indigo-800 animate-fadeIn">
                      <select required value={outroDispositivo} onChange={e => setOutroDispositivo(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800 outline-none text-slate-800 dark:text-slate-100 font-bold shadow-sm">
                        <option value="">Selecione...</option>
                        <option value="Cateter Nasal">Cateter Nasal</option><option value="Máscara Facial">Máscara Facial</option><option value="VNI">VNI</option><option value="CAFN">CAFN</option><option value="TQT (O2)">TQT com O2</option>
                      </select>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-8 border border-slate-200 dark:border-slate-700 shadow-sm">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-900/20 text-amber-500 dark:text-amber-400 flex items-center justify-center"><i className="fas fa-history"></i></div>
              <h3 className="font-display font-bold text-xl text-slate-800 dark:text-white">História Clínica</h3>
            </div>
            <div className="space-y-6">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase ml-1">Hipótese Diagnóstica</label>
                <textarea required value={diagnostico} onChange={e => setDiagnostico(e.target.value)} rows={3} className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none resize-none text-slate-800 dark:text-slate-100 font-bold placeholder:text-slate-400" placeholder="Motivo da internação..." />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase ml-1">Comorbidades</label>
                <textarea value={comorbidades} onChange={e => setComorbidades(e.target.value)} rows={2} className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none resize-none text-slate-800 dark:text-slate-100 font-bold placeholder:text-slate-400" placeholder="Antecedentes..." />
              </div>
            </div>
          </div>

          {errorMsg && <div className="p-4 bg-red-50 dark:bg-rose-900/20 text-red-600 dark:text-rose-400 rounded-2xl font-bold flex items-center gap-3 animate-wiggle border border-red-100 dark:border-rose-900/50"><i className="fas fa-exclamation-triangle"></i>{errorMsg}</div>}

          <div className="flex items-center justify-end gap-4">
            <button type="button" onClick={onBack} className="px-8 py-4 rounded-2xl font-bold text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 transition-all uppercase text-xs">Descartar</button>
            <button type="submit" disabled={isSubmitting || isVM === null} className="px-12 py-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-bold shadow-xl flex items-center gap-3 transition-all disabled:opacity-30 uppercase text-xs tracking-widest">
              {isSubmitting ? <><i className="fas fa-circle-notch fa-spin"></i> Salvando...</> : <><i className="fas fa-save"></i> {editingId ? 'Atualizar' : 'Finalizar Admissão'}</>}
            </button>
          </div>
        </form>
      ) : (
        <div className="space-y-6 pb-24 animate-fadeIn font-sans">
          <div className="bg-white dark:bg-slate-800 p-8 rounded-[2.5rem] border border-slate-200 dark:border-slate-700 shadow-sm">
            <div className="flex flex-col md:flex-row gap-4 mb-8">
              <div className="relative flex-1">
                <i className="fas fa-search absolute left-5 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400"></i>
                <input type="text" placeholder="Buscar paciente..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="w-full pl-14 pr-6 py-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-500 transition-all text-slate-800 dark:text-slate-100 font-bold" />
              </div>
              <div className="w-full md:w-48">
                <select 
                  value={searchPosto} 
                  onChange={e => {
                    setSearchPosto(e.target.value);
                    setSearchLeito('todos');
                  }}
                  className="w-full px-6 py-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-500 transition-all text-slate-800 dark:text-slate-100 font-bold appearance-none"
                >
                  <option value="todos">Todos os Postos</option>
                  {['A', 'B'].map(p => (
                    <option key={p} value={p}>Posto {p}</option>
                  ))}
                </select>
              </div>
              <div className="w-full md:w-48">
                <select 
                  value={searchLeito} 
                  onChange={e => setSearchLeito(e.target.value)}
                  className="w-full px-6 py-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-500 transition-all text-slate-800 dark:text-slate-100 font-bold appearance-none"
                >
                  <option value="todos">Todos os Leitos</option>
                  {searchPosto === 'todos' ? (
                    Array.from({ length: 20 }, (_, i) => i + 1).map(l => (
                      <option key={l} value={l.toString()}>Leito {l}</option>
                    ))
                  ) : (
                    Array.from({ length: 10 }, (_, i) => {
                      const start = searchPosto === 'B' ? 11 : 1;
                      const num = String(start + i);
                      return <option key={num} value={num}>Leito {num}</option>;
                    })
                  )}
                </select>
              </div>
              <div className="w-full md:w-48">
                <select 
                  value={searchStatus} 
                  onChange={e => setSearchStatus(e.target.value as any)}
                  className="w-full px-6 py-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-500 transition-all text-slate-800 dark:text-slate-100 font-bold appearance-none"
                >
                  <option value="ativos">Apenas Ativos</option>
                  <option value="todos">Todos os Registros</option>
                </select>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest border-b border-slate-100 dark:border-slate-700">
                    <th className="px-4 py-4">Paciente</th>
                    <th className="px-4 py-4">Posto / Leito</th>
                    <th className="px-4 py-4">Status</th>
                    <th className="px-4 py-4">Suporte</th>
                    <th className="px-4 py-4 text-right">Ver</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
                  {isLoadingList ? <tr><td colSpan={4} className="py-20 text-center"><i className="fas fa-circle-notch fa-spin text-3xl text-indigo-500"></i></td></tr> :
                   admissionsList.length > 0 ? admissionsList.map((adm) => (
                    <tr key={adm.id} className="group hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors">
                      <td className="px-4 py-4">
                        <p className="font-bold text-base text-slate-800 dark:text-slate-100 leading-tight">{adm.patient_name}</p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase">{adm.age} | {adm.gender}</p>
                      </td>
                      <td className="px-4 py-4"><span className="text-xs font-bold text-slate-700 dark:text-slate-200">P-{adm.posto} L-{adm.leito}</span></td>
                      <td className="px-4 py-4">
                        <button 
                          onClick={() => {
                            setOutcomePatient(adm);
                            setIsOutcomeModalOpen(true);
                          }}
                          className={`px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-tighter transition-all hover:scale-105 active:scale-95 ${
                            adm.status === 'Em Unidade' || adm.status === 'CONTINUANTE' ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200' : 
                            adm.status === 'Óbito' ? 'bg-slate-200 text-slate-700 hover:bg-slate-300' : 
                            adm.status === 'Alta' ? 'bg-blue-100 text-blue-700 hover:bg-blue-200' : 'bg-amber-100 text-amber-700 hover:bg-amber-200'
                          }`}
                          title="Clique para alterar o desfecho"
                        >
                          {adm.status === 'CONTINUANTE' ? 'Em Unidade' : adm.status}
                        </button>
                      </td>
                      <td className="px-4 py-4">
                        <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md ${adm.is_vm ? 'bg-cyan-100 text-cyan-600' : 'bg-emerald-100 text-emerald-600'}`}>
                          {adm.is_vm ? (adm.modo_ventilatorio || 'VM') : (adm.other_device || 'AA')}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button onClick={() => setSelectedPatient(adm)} className="w-10 h-10 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:shadow-md transition-all">
                            <i className="fas fa-eye"></i>
                          </button>
                          {userRole === 'admin' && (
                            <button 
                              onClick={() => handleDeleteAdmission(adm.id, adm.patient_name)} 
                              className="w-10 h-10 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:shadow-md transition-all"
                              title="Excluir Registro"
                            >
                              <i className="fas fa-trash-alt"></i>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )) : <tr><td colSpan={4} className="py-20 text-center text-slate-500 dark:text-slate-400 italic font-bold">Nenhum registro encontrado.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
      {/* Modal de Desfecho */}
      {isOutcomeModalOpen && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6">
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md transition-opacity" onClick={() => { setIsOutcomeModalOpen(false); setOutcomePatient(null); setSelectedOutcome(null); }}></div>
          <div className="relative bg-white dark:bg-slate-900 rounded-[3rem] p-8 sm:p-10 max-w-lg w-full shadow-2xl border border-white/20 animate-fadeIn z-10 overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500"></div>
            
            <div className="flex items-center gap-4 mb-8">
              <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-2xl text-indigo-600">
                <i className="fas fa-door-open"></i>
              </div>
              <div>
                <h3 className="text-2xl font-display font-bold text-slate-800 dark:text-white leading-tight">Designar Desfecho</h3>
                <p className="text-[10px] font-black uppercase text-slate-500 dark:text-slate-400 tracking-[0.2em] mt-1">Paciente: {outcomePatient?.patient_name}</p>
              </div>
            </div>
            
            {!selectedOutcome ? (
              <div className="grid grid-cols-2 gap-4 mb-10">
                {[
                  { id: 'Alta', label: 'Alta Hospitalar', icon: 'fa-home', color: 'bg-blue-50 text-blue-600 border-blue-100 hover:bg-blue-600 hover:text-white', desc: 'Paciente liberado' },
                  { id: 'Óbito', label: 'Óbito', icon: 'fa-cross', color: 'bg-slate-50 text-slate-600 border-slate-100 hover:bg-slate-700 hover:text-white', desc: 'Falecimento' },
                  { id: 'Evasão', label: 'Evasão', icon: 'fa-running', color: 'bg-amber-50 text-amber-600 border-amber-100 hover:bg-amber-600 hover:text-white', desc: 'Saída não autorizada' },
                  { id: 'CONTINUANTE', label: 'Reativar', icon: 'fa-hospital-user', color: 'bg-emerald-50 text-emerald-600 border-emerald-100 hover:bg-emerald-600 hover:text-white', desc: 'Voltar para unidade' }
                ].map(opt => (
                  <button 
                    key={opt.id} 
                    disabled={isUpdatingOutcome}
                    onClick={() => {
                      if (opt.id === 'CONTINUANTE') {
                        handleOutcomeUpdate(opt.id);
                      } else {
                        setSelectedOutcome(opt.id);
                      }
                    }}
                    className={`group p-6 rounded-3xl border-2 transition-all flex flex-col items-center text-center gap-3 hover:scale-[1.02] active:scale-95 shadow-sm hover:shadow-xl disabled:opacity-50 ${opt.color}`}
                  >
                    <i className={`fas ${opt.icon} text-2xl mb-1`}></i>
                    <div className="space-y-0.5">
                      <p className="font-black text-[11px] uppercase tracking-widest">{opt.label}</p>
                      <p className="text-[9px] font-medium opacity-60 group-hover:opacity-100">{opt.desc}</p>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="space-y-6 mb-10 animate-fadeIn">
                <div className="p-6 bg-indigo-50 dark:bg-indigo-900/20 rounded-3xl border border-indigo-100 dark:border-indigo-800">
                  <label className="text-xs font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-widest mb-3 block">Data do Desfecho ({selectedOutcome})</label>
                  <input 
                    type="date" 
                    value={outcomeDate}
                    onChange={(e) => setOutcomeDate(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800 outline-none text-slate-800 dark:text-slate-100 font-bold"
                  />
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-3 font-medium italic">Informe a data exata em que ocorreu o desfecho para precisão dos indicadores.</p>
                </div>
                
                <div className="flex gap-3">
                  <button 
                    disabled={isUpdatingOutcome}
                    onClick={() => setSelectedOutcome(null)}
                    className="flex-1 py-4 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold text-xs uppercase rounded-2xl transition-all disabled:opacity-50"
                  >
                    Voltar
                  </button>
                  <button 
                    disabled={isUpdatingOutcome}
                    onClick={() => handleOutcomeUpdate(selectedOutcome, outcomeDate)}
                    className="flex-[2] py-4 bg-indigo-600 text-white font-bold text-xs uppercase rounded-2xl shadow-lg hover:bg-indigo-700 transition-all disabled:opacity-50"
                  >
                    {isUpdatingOutcome ? 'Salvando...' : 'Confirmar Desfecho'}
                  </button>
                </div>
              </div>
            )}

            <div className="flex gap-4">
              {!selectedOutcome && (
                <button 
                  onClick={() => {
                    setIsOutcomeModalOpen(false);
                    setOutcomePatient(null);
                    setSelectedOutcome(null);
                  }}
                  className="flex-1 py-4 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-black text-[10px] uppercase tracking-widest hover:bg-slate-200 dark:hover:bg-slate-700 rounded-2xl transition-all"
                >
                  Cancelar
                </button>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

export default AdmissionsView;