import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'sonner';
import { supabase } from '../lib/supabase';
import { fetchAdmissions, saveEvolution, fetchStaffCatalog, fetchConducts, fetchLastEvolution, updateAdmission, fetchGoals, fetchLatestPostoEvolutions } from '../services/api';
import { CONDUTAS_MOTORAS, CONDUTAS_RESPIRATORIAS, METAS_MOTORAS, METAS_RESPIRATORIAS } from '../constants';
import { UserProfile } from '../types';

interface Props {
  onBack: () => void;
  userRole?: 'admin' | 'user';
  posto?: string; 
  currentUser?: UserProfile | null;
  initialPrintModalOpen?: boolean;
}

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

const EvolutionView: React.FC<Props> = ({ onBack, userRole, posto: propPosto, currentUser, initialPrintModalOpen }) => {
  const [activeSection, setActiveSection] = useState<string>('identificacao');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  
  const [showReport, setShowReport] = useState(false);
  const [reportText, setReportText] = useState('');
  const [copied, setCopied] = useState(false);

  // Estados para Impressão em Lote
  const [showPrintModal, setShowPrintModal] = useState(initialPrintModalOpen || false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [printPosto, setPrintPosto] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [searchMode, setSearchMode] = useState<'name' | 'active'>('name');
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState<any | null>(null);
  const [turnos, setTurnos] = useState<string[]>([]);
  const [internalPosto, setInternalPosto] = useState<string>(propPosto || 'A');

  const [doctorsList, setDoctorsList] = useState<any[]>([]);
  const [nursesList, setNursesList] = useState<any[]>([]);
  const [dynamicConducts, setDynamicConducts] = useState<any[]>([]);
  const [dynamicGoals, setDynamicGoals] = useState<any[]>([]);
  const [isStaffLoading, setIsStaffLoading] = useState(false);
  const [medico, setMedico] = useState('');
  const [enfermeiro, setEnfermeiro] = useState('');

  // Persistência de Equipe por Turno
  useEffect(() => {
    if (turnos.length > 0) {
      const currentTurno = turnos[0];
      const savedMedico = localStorage.getItem(`last_medico_${currentTurno}`);
      const savedEnfermeiro = localStorage.getItem(`last_enfermeiro_${currentTurno}`);
      
      if (savedMedico && !medico) setMedico(savedMedico);
      if (savedEnfermeiro && !enfermeiro) setEnfermeiro(savedEnfermeiro);
    }
  }, [turnos]);

  useEffect(() => {
    if (turnos.length > 0 && medico) {
      turnos.forEach(t => localStorage.setItem(`last_medico_${t}`, medico));
    }
  }, [medico, turnos]);

  useEffect(() => {
    if (turnos.length > 0 && enfermeiro) {
      turnos.forEach(t => localStorage.setItem(`last_enfermeiro_${t}`, enfermeiro));
    }
  }, [enfermeiro, turnos]);

  const [metasMotoras, setMetasMotoras] = useState<string[]>([]);
  const [metasResp, setMetasResp] = useState<string[]>([]);
  const [isSedated, setIsSedated] = useState<boolean>(false);
  const [rass, setRass] = useState('');
  const [glasgow, setGlasgow] = useState('');
  const [ritmoCardiaco, setRitmoCardiaco] = useState('SINUSAL');
  const [hemodinamica, setHemodinamica] = useState('ESTÁVEL');
  const [dvas, setDvas] = useState('SEM USO DE DVA');
  const [isVM, setIsVM] = useState<boolean | null>(null);
  const [modoVM, setModoVM] = useState('PCV');
  const [parametrosVM, setParametrosVM] = useState('');
  const [hasOutroDisp, setHasOutroDisp] = useState<boolean | null>(null);
  const [qualDisp, setQualDisp] = useState('Cateter Nasal');
  const [marcadoresResp, setMarcadoresResp] = useState('ESTÁVEIS');
  const [padraoResp, setPadraoResp] = useState('EUPNEIA');
  const [spo2, setSpo2] = useState('> 95%');
  const [esforcoResp, setEsforcoResp] = useState('AUSENTE');
  const [auscultaPulmonar, setAuscultaPulmonar] = useState('');
  const [examesImagem, setExamesImagem] = useState('');
  const [raioX, setRaioX] = useState('');
  const [nivelIndependencia, setNivelIndependencia] = useState('DEPENDENTE');
  const [imsScore, setImsScore] = useState(''); 
  const [mrcScore, setMrcScore] = useState(''); 
  const [obs, setObs] = useState<{ Matutino: string; Vespertino: string; Noturno: string }>({ 'Matutino': '', 'Vespertino': '', 'Noturno': '' });
  const [treElegivel, setTreElegivel] = useState<boolean | null>(null);
  const [dataTre, setDataTre] = useState('');
  const [motivoNaoTre, setMotivoNaoTre] = useState('');
  const [fimVM, setFimVM] = useState<boolean | null>(null);
  const [motivoFimVM, setMotivoFimVM] = useState('');
  const [falhaExtubacao, setFalhaExtubacao] = useState<boolean | null>(null);
  const [motivoFalhaExt, setMotivoFalhaExt] = useState('');
  const [houveAspiracao, setHouveAspiracao] = useState<boolean | null>(null); 
  const [dataAspiracao, setDataAspiracao] = useState('');
  const [desfechoPlantao, setDesfechoPlantao] = useState<'Nenhum' | 'Alta' | 'Evasão' | 'Óbito'>('Nenhum');
  const [dataDesfecho, setDataDesfecho] = useState('');
  const [recomendaMotoras, setRecomendaMotoras] = useState<string[]>([]);
  const [recomendaResp, setRecomendaResp] = useState<string[]>([]);

  const [novaIntubacao, setNovaIntubacao] = useState<boolean | null>(null);
  const [motivoNovaIntubacao, setMotivoNovaIntubacao] = useState('');
  const [isReintubacao, setIsReintubacao] = useState<boolean | null>(null);
  const [motivoReintubacao, setMotivoReintubacao] = useState('');
  const [isFalhaExtubacaoReint, setIsFalhaExtubacaoReint] = useState<boolean | null>(null);
  const [tipoViaAerea, setTipoViaAerea] = useState<'TOT' | 'TQT' | ''>('');
  const [tqtArAmbiente, setTqtArAmbiente] = useState<boolean>(false);
  const [showAllShifts, setShowAllShifts] = useState(false);
  const [isSavingDraft, setIsSavingDraft] = useState(false);

  const handleSaveDraft = () => {
    if (!selectedPatient) return;
    setIsSavingDraft(true);
    try {
      const draftData = {
        medico, enfermeiro, metasMotoras, metasResp, isSedated, rass, glasgow,
        ritmoCardiaco, hemodinamica, dvas, isVM, modoVM, parametrosVM,
        hasOutroDisp, qualDisp, marcadoresResp, padraoResp, spo2, esforcoResp,
        auscultaPulmonar, examesImagem, raioX, nivelIndependencia, imsScore,
        mrcScore, obs, treElegivel, dataTre, motivoNaoTre, fimVM, motivoFimVM,
        falhaExtubacao, motivoFalhaExt, houveAspiracao, dataAspiracao,
        desfechoPlantao, dataDesfecho, recomendaMotoras, recomendaResp,
        novaIntubacao, motivoNovaIntubacao, isReintubacao, motivoReintubacao,
        isFalhaExtubacaoReint, tipoViaAerea, tqtArAmbiente, turnos
      };
      localStorage.setItem(`evolution_draft_${selectedPatient.id}`, JSON.stringify(draftData));
      // Feedback visual temporário
      const btns = ['btn-save-draft', 'btn-save-draft-main'];
      btns.forEach(id => {
        const btn = document.getElementById(id);
        if (btn) {
          const originalText = btn.innerHTML;
          btn.innerHTML = '<i class="fas fa-check mr-2"></i> Salvo!';
          setTimeout(() => { btn.innerHTML = originalText; }, 2000);
        }
      });
    } catch (err) {
      console.error("Erro ao salvar rascunho:", err);
    } finally {
      setIsSavingDraft(false);
    }
  };

  useEffect(() => {
    const loadInitialData = async () => {
      setIsStaffLoading(true);
      try {
        const [staff, conducts, goals] = await Promise.all([
          fetchStaffCatalog(),
          fetchConducts(),
          fetchGoals()
        ]);
        setDoctorsList(staff.filter((s: any) => s.type === 'medico'));
        setNursesList(staff.filter((s: any) => s.type === 'enfermeiro'));
        setDynamicConducts(conducts);
        setDynamicGoals(goals);
      } catch (err) {
        console.error("Erro ao carregar dados iniciais:", err);
      } finally {
        setIsStaffLoading(false);
      }
    };
    loadInitialData();
  }, []);

  useEffect(() => {
    const handler = setTimeout(async () => {
      if (searchMode === 'name' && searchQuery.length > 2 && !selectedPatient) {
        const data = await fetchAdmissions(searchQuery);
        setSuggestions(data || []);
        setShowSuggestions(true);
      } else if (searchMode === 'active' && !selectedPatient) {
        const data = await fetchAdmissions(undefined, internalPosto, true);
        const sortedData = (data || []).sort((a: any, b: any) => {
          const leitoA = parseInt(a.leito) || 0;
          const leitoB = parseInt(b.leito) || 0;
          return leitoA - leitoB;
        });
        setSuggestions(sortedData);
        setShowSuggestions(true);
      } else {
        setSuggestions([]);
        setShowSuggestions(false);
      }
    }, 300);
    return () => clearTimeout(handler);
  }, [searchQuery, selectedPatient, searchMode, internalPosto]);

  // AUTO-FILL LOGIC: Carrega dados ao selecionar o paciente
  useEffect(() => {
    if (selectedPatient) {
      const fillForm = async () => {
        try {
          // 1. Primeiro, preenche com os dados base da Admissão (Caso não haja evolução)
          setImsScore(String(selectedPatient.ims_score || '0'));
          setMrcScore(String(selectedPatient.mrc_score || '0'));
          setIsVM(selectedPatient.is_vm);
          if (selectedPatient.is_vm) {
            setModoVM(selectedPatient.modo_ventilatorio || 'PCV');
            // Tenta definir o tipo de via aérea baseado nos dados da admissão
            setTipoViaAerea(selectedPatient.rima_labial ? 'TOT' : 'TQT');
          } else {
            const disp = selectedPatient.other_device;
            if (disp && disp !== 'Ar Ambiente') {
              setHasOutroDisp(true);
              setQualDisp(disp);
            } else {
              setHasOutroDisp(false);
            }
          }

          // 2. Busca a última evolução para atualizar com dados mais recentes
          const lastEvo = await fetchLastEvolution(selectedPatient.id);
          
          if (lastEvo) {
            // Prioriza o médico/enfermeiro salvo por turno se já houver um definido no localStorage para o turno atual
            const currentTurno = turnos[0];
            const savedMedico = currentTurno ? localStorage.getItem(`last_medico_${currentTurno}`) : null;
            const savedEnfermeiro = currentTurno ? localStorage.getItem(`last_enfermeiro_${currentTurno}`) : null;

            setMedico(savedMedico || lastEvo.medico || '');
            setEnfermeiro(savedEnfermeiro || lastEvo.enfermeiro || '');
            setIsSedated(lastEvo.is_sedated);
            
            if (lastEvo.is_sedated) setRass(lastEvo.rass || '');
            else setGlasgow(lastEvo.glasgow ? String(lastEvo.glasgow) : '');
            
            setNivelIndependencia(lastEvo.nivel_independencia || 'DEPENDENTE');
            setRitmoCardiaco(lastEvo.ritmo_cardiaco || 'SINUSAL');
            setHemodinamica(lastEvo.hemodinamica || 'ESTÁVEL');
            setDvas(lastEvo.dvas || 'SEM USO DE DVA');
            
            setIsVM(lastEvo.is_vm);
            if (lastEvo.is_vm) {
               setModoVM(lastEvo.modo_vm || 'PCV');
               setParametrosVM(lastEvo.parametros_vm || '');
               setTipoViaAerea(lastEvo.tipo_via_aerea || '');
            } else {
               const dispositivo = lastEvo.outro_disp;
               if (!dispositivo || dispositivo === 'Ar Ambiente') {
                  setHasOutroDisp(false);
                  setQualDisp('Cateter Nasal');
                  setTqtArAmbiente(lastEvo.tqt_ar_ambiente || false);
               } else {
                  setHasOutroDisp(true);
                  setQualDisp(dispositivo);
               }
            }
            
            setSpo2(lastEvo.spo2 || '> 95%');
            setPadraoResp(lastEvo.padrao_resp || 'EUPNEIA');
            setEsforcoResp(lastEvo.esforco_resp || 'AUSENTE');
            setAuscultaPulmonar(lastEvo.ausculta_pulmonar || '');
            setMarcadoresResp(lastEvo.marcadores_resp || '');
            setExamesImagem(lastEvo.exames_imagem || '');
            setRaioX(lastEvo.raio_x || '');
            
            // Prioriza o score da última evolução se existir
            setImsScore(lastEvo.ims_score !== null ? String(lastEvo.ims_score) : String(selectedPatient.ims_score || '0'));
            setMrcScore(lastEvo.forca_muscular !== null ? String(lastEvo.forca_muscular) : String(selectedPatient.mrc_score || '0'));
            
            setMetasMotoras(lastEvo.metas_motoras || []);
            setMetasResp(lastEvo.metas_resp || []);
            setRecomendaMotoras(lastEvo.condutas_motoras || []);
            setRecomendaResp(lastEvo.condutas_resp || []);
            
            setObs({
              Matutino: lastEvo.obs_matutino || '',
              Vespertino: lastEvo.obs_vespertino || '',
              Noturno: lastEvo.obs_noite || ''
            });
          }

          // 3. Verifica se existe rascunho salvo localmente para este paciente
          const savedDraft = localStorage.getItem(`evolution_draft_${selectedPatient.id}`);
          if (savedDraft) {
            try {
              const draft = JSON.parse(savedDraft);
              if (draft.medico !== undefined) setMedico(draft.medico);
              if (draft.enfermeiro !== undefined) setEnfermeiro(draft.enfermeiro);
              if (draft.metasMotoras !== undefined) setMetasMotoras(draft.metasMotoras);
              if (draft.metasResp !== undefined) setMetasResp(draft.metasResp);
              if (draft.isSedated !== undefined) setIsSedated(draft.isSedated);
              if (draft.rass !== undefined) setRass(draft.rass);
              if (draft.glasgow !== undefined) setGlasgow(draft.glasgow);
              if (draft.ritmoCardiaco !== undefined) setRitmoCardiaco(draft.ritmoCardiaco);
              if (draft.hemodinamica !== undefined) setHemodinamica(draft.hemodinamica);
              if (draft.dvas !== undefined) setDvas(draft.dvas);
              if (draft.isVM !== undefined) setIsVM(draft.isVM);
              if (draft.modoVM !== undefined) setModoVM(draft.modoVM);
              if (draft.parametrosVM !== undefined) setParametrosVM(draft.parametrosVM);
              if (draft.hasOutroDisp !== undefined) setHasOutroDisp(draft.hasOutroDisp);
              if (draft.qualDisp !== undefined) setQualDisp(draft.qualDisp);
              if (draft.marcadoresResp !== undefined) setMarcadoresResp(draft.marcadoresResp);
              if (draft.padraoResp !== undefined) setPadraoResp(draft.padraoResp);
              if (draft.spo2 !== undefined) setSpo2(draft.spo2);
              if (draft.esforcoResp !== undefined) setEsforcoResp(draft.esforcoResp);
              if (draft.auscultaPulmonar !== undefined) setAuscultaPulmonar(draft.auscultaPulmonar);
              if (draft.examesImagem !== undefined) setExamesImagem(draft.examesImagem);
              if (draft.raioX !== undefined) setRaioX(draft.raioX);
              if (draft.nivelIndependencia !== undefined) setNivelIndependencia(draft.nivelIndependencia);
              if (draft.imsScore !== undefined) setImsScore(draft.imsScore);
              if (draft.mrcScore !== undefined) setMrcScore(draft.mrcScore);
              if (draft.obs !== undefined) setObs(draft.obs);
              if (draft.treElegivel !== undefined) setTreElegivel(draft.treElegivel);
              if (draft.dataTre !== undefined) setDataTre(draft.dataTre);
              if (draft.motivoNaoTre !== undefined) setMotivoNaoTre(draft.motivoNaoTre);
              if (draft.fimVM !== undefined) setFimVM(draft.fimVM);
              if (draft.motivoFimVM !== undefined) setMotivoFimVM(draft.motivoFimVM);
              if (draft.falhaExtubacao !== undefined) setFalhaExtubacao(draft.falhaExtubacao);
              if (draft.motivoFalhaExt !== undefined) setMotivoFalhaExt(draft.motivoFalhaExt);
              if (draft.houveAspiracao !== undefined) setHouveAspiracao(draft.houveAspiracao);
              if (draft.dataAspiracao !== undefined) setDataAspiracao(draft.dataAspiracao);
              if (draft.desfechoPlantao !== undefined) setDesfechoPlantao(draft.desfechoPlantao);
              if (draft.dataDesfecho !== undefined) setDataDesfecho(draft.dataDesfecho);
              if (draft.recomendaMotoras !== undefined) setRecomendaMotoras(draft.recomendaMotoras);
              if (draft.recomendaResp !== undefined) setRecomendaResp(draft.recomendaResp);
              if (draft.novaIntubacao !== undefined) setNovaIntubacao(draft.novaIntubacao);
              if (draft.motivoNovaIntubacao !== undefined) setMotivoNovaIntubacao(draft.motivoNovaIntubacao);
              if (draft.isReintubacao !== undefined) setIsReintubacao(draft.isReintubacao);
              if (draft.motivoReintubacao !== undefined) setMotivoReintubacao(draft.motivoReintubacao);
              if (draft.isFalhaExtubacaoReint !== undefined) setIsFalhaExtubacaoReint(draft.isFalhaExtubacaoReint);
              if (draft.tipoViaAerea !== undefined) setTipoViaAerea(draft.tipoViaAerea);
              if (draft.tqtArAmbiente !== undefined) setTqtArAmbiente(draft.tqtArAmbiente);
              if (draft.turnos !== undefined) setTurnos(draft.turnos);
            } catch (e) {
              console.error("Erro ao carregar rascunho:", e);
            }
          }
        } catch (err) {
          console.error("Erro ao carregar dados para preenchimento:", err);
        }
      };
      fillForm();
    }
  }, [selectedPatient]);

  const appendOccurrenceToObs = (text: string) => {
    if (turnos.length === 0) return;
    setObs(prev => {
      const newObs = { ...prev };
      turnos.forEach(t => {
        const currentText = newObs[t as keyof typeof newObs] || '';
        if (!currentText.includes(text)) {
          const separator = currentText ? '\n' : '';
          newObs[t as keyof typeof newObs] = currentText + separator + text;
        }
      });
      return newObs;
    });
  };

  const handleBatchPrint = async () => {
    if (!printPosto) return;
    setIsPrinting(true);
    try {
      const results = await fetchLatestPostoEvolutions(printPosto);
      
      const startBed = printPosto === 'B' ? 11 : 1;
      
      const startBedInt = startBed;
      const endBedInt = startBed + 9;

      const fullPostoData = Array.from({ length: 10 }, (_, i) => {
        const bedNum = String(startBed + i);
        // Apenas pacientes ativos ocupam o leito na passagem de plantão
        const bedPatients = results.filter(
          r => String(r.admission.leito) === bedNum && r.admission.is_active === true
        );
        
        // Se houver mais de um ativo por inconsistência, pega o mais recente
        const sorted = bedPatients.sort((a, b) =>
          new Date(b.admission.created_at).getTime() - new Date(a.admission.created_at).getTime()
        );

        const existing = sorted[0];

        return existing || { 
          admission: { leito: bedNum, patient_name: 'LEITO VAGO', diagnostico: '--', comorbidades: '--' }, 
          evolution: null 
        };
      });

      const doctors = Array.from(new Set(fullPostoData.map(d => d.evolution?.medico).filter(Boolean)));
      const nurses = Array.from(new Set(fullPostoData.map(d => d.evolution?.enfermeiro).filter(Boolean)));
      
      const today = new Date().toLocaleDateString('pt-BR');
      
      // Contagens baseadas nos 10 leitos selecionados
      const activeCount = fullPostoData.filter(r => 
        r.admission.id && r.admission.is_active
      ).length;

      const postoBedResults = results.filter(r => {
        const bed = parseInt(String(r.admission.leito), 10);
        return !isNaN(bed) && bed >= startBedInt && bed <= endBedInt;
      });

      const altaCount = postoBedResults.filter(r => 
        r.evolution?.desfecho_plantao === 'Alta' && 
        new Date(r.evolution.created_at).toLocaleDateString('pt-BR') === today
      ).length;

      const obitoCount = postoBedResults.filter(r => 
        r.evolution?.desfecho_plantao === 'Óbito' && 
        new Date(r.evolution.created_at).toLocaleDateString('pt-BR') === today
      ).length;

      const userCrefito = currentUser?.professional_register ? `CREFITO ${currentUser.professional_register} - ` : '';
      const userFullName = currentUser?.full_name?.toUpperCase() || '--';

      const css = `
        @media print { 
            @page { size: A4 landscape; margin: 8mm; } 
            .page-break { page-break-after: always; height: 100%; display: flex; flex-direction: column; justify-content: flex-start; }
            .page-break:last-child { page-break-after: auto; }
        }
        body { font-family: 'Inter', Arial, sans-serif; font-size: 8px; color: #1a1a1a; background: white; padding: 0; margin: 0; }
        .evolution-print-container { width: 280mm; margin: 0 auto; }
        .excel-table { width: 100%; border-collapse: collapse; border: 1.2px solid #3730a3; table-layout: fixed; margin-bottom: 8px; }
        .excel-table td { border: 0.8px solid #cbd5e1; padding: 3px 5px; vertical-align: middle; word-wrap: break-word; min-height: 16px; white-space: normal; }
        .bg-header-green { background-color: #eef2ff !important; -webkit-print-color-adjust: exact !important; }
        .bg-dark-green { background-color: #3730a3 !important; color: white !important; -webkit-print-color-adjust: exact !important; }
        .bg-yellow-note { background-color: #fffdf5 !important; -webkit-print-color-adjust: exact !important; }
        .bg-orange-note { background-color: #fff8f1 !important; -webkit-print-color-adjust: exact !important; }
        .font-bold { font-weight: 700; }
        .text-center { text-align: center; }
        .uppercase { text-transform: uppercase; }
        .label-cell { font-weight: 700; color: #475569; font-size: 7.5px; text-transform: uppercase; }
        .top-header-box { width: 100%; margin-bottom: 12px; display: grid; grid-template-columns: 1.2fr 1.5fr 1fr; gap: 10px; }
        .header-item { border: 1.2px solid #3730a3; padding: 6px; border-radius: 6px; }
        .patient-block { height: 48%; margin-bottom: 1%; border: 1.2px solid #3730a3; border-radius: 4px; overflow: hidden; page-break-inside: avoid; }
        .patient-block-first-page { height: 39% !important; }
        .section-header-title { background-color: #e0e7ff; font-weight: 800; text-align: center; text-transform: uppercase; font-size: 8.5px; color: #3730a3; border-top: 1.2px solid #3730a3 !important; border-bottom: 1.2px solid #3730a3 !important; height: 18px !important; }
        .value-text { font-weight: 600; color: #0f172a; font-size: 7.5px; }
      `;

      const renderHeader = () => `
        <div class="top-header-box">
          <div class="header-item">
            <div class="label-cell">UNIDADE / SETOR</div>
            <div class="font-bold text-xl">POSTO ${printPosto}</div>
            <div class="text-[10px] font-black text-indigo-700 uppercase tracking-tighter">PASSAGEM DE PLANTÃO</div>
          </div>
          <div class="header-item">
            <div class="label-cell">EQUIPE RESPONSÁVEL PELO TURNO ${turnos.join(', ').toUpperCase()}</div>
            <div class="text-[9.5px] mt-1"><span class="font-bold">MÉDICO:</span> ${doctors[0] || '--'}</div>
            <div class="text-[9.5px]"><span class="font-bold">FISIOTERAPEUTA:</span> ${userCrefito}${userFullName}</div>
            <div class="text-[9.5px]"><span class="font-bold">ENFERMEIRO:</span> ${nurses.join(' / ') || '--'}</div>
          </div>
          <div class="header-item text-right">
            <div class="label-cell">DADOS DE EMISSÃO</div>
            <div class="font-bold text-[10px] uppercase">RELATÓRIO DIÁRIO</div>
            <div class="text-[9.5px] mt-1">Data: ${new Date().toLocaleDateString('pt-BR')}</div>
            <div class="text-[9.5px] font-bold text-indigo-600 uppercase">PACIENTES ATIVOS NO TURNO: ${activeCount} / 10</div>
            ${altaCount > 0 ? `<div class="text-[8px] font-bold text-emerald-600 uppercase">ALTAS NO TURNO: ${altaCount}</div>` : ''}
            ${obitoCount > 0 ? `<div class="text-[8px] font-bold text-rose-600 uppercase">ÓBITOS NO TURNO: ${obitoCount}</div>` : ''}
          </div>
        </div>
      `;

      const renderPatient = (item: any, isFirstPage: boolean) => {
        const evo = item.evolution;
        const adm = item.admission;
        const hasData = !!evo;

        return `
          <div class="patient-block ${isFirstPage ? 'patient-block-first-page' : ''}">
            <table class="excel-table" style="margin-bottom: 0;">
              <colgroup>${Array(18).fill('<col style="width: 5.55%"/>').join('')}</colgroup>
              <tbody>
                <tr class="bg-dark-green">
                  <td colspan="2" class="font-bold text-center uppercase">LEITO ${adm.leito}</td>
                  <td colspan="7" class="font-bold text-center uppercase" style="font-size: 10px">${adm.patient_name}</td>
                  <td colspan="3" class="font-bold text-center">COND. PRÉVIA:</td>
                  <td colspan="4" class="font-bold text-center uppercase">PRESERVADA? ${hasData ? 'SIM' : '--'}</td>
                  <td colspan="2" class="font-bold text-center uppercase">IMS hj: ${evo?.ims_score ?? '--'}</td>
                </tr>
                <tr>
                  <td colspan="2" class="bg-header-green label-cell">DIAGNÓSTICOS:</td>
                  <td colspan="16" class="value-text uppercase">${adm.diagnostico}</td>
                </tr>
                <tr>
                  <td colspan="2" class="bg-header-green label-cell">COMORBIDADES:</td>
                  <td colspan="16" class="value-text uppercase">${adm.comorbidades || '--'}</td>
                </tr>
                <tr>
                  <td colspan="2" class="bg-header-green label-cell">META FISIO:</td>
                  <td colspan="16" class="value-text uppercase" style="color: #4338ca">
                    ${(evo?.metas_motoras || []).join(', ') || '--'} / ${(evo?.metas_resp || []).join(', ') || '--'}
                  </td>
                </tr>
                <tr><td colspan="18" class="section-header-title">AVALIAÇÃO CINETICOFUNCIONAL</td></tr>
                <tr>
                  <td colspan="3" class="bg-header-green label-cell">HIST. MOTOR:</td>
                  <td colspan="6" class="value-text uppercase">${evo?.nivel_independencia || '--'}</td>
                  <td colspan="3" class="bg-header-green label-cell">HIST. RESP:</td>
                  <td colspan="6" class="value-text uppercase">
                    ${evo?.is_vm ? `${evo.tipo_via_aerea || 'TOT'}/${evo.modo_vm}` : `ESPONTÂNEA: ${evo?.outro_disp || '--'}`}
                  </td>
                </tr>
                <tr>
                  <td colspan="3" class="bg-header-green label-cell">NEUROLOGIA:</td>
                  <td colspan="6" class="value-text">GLASGOW: ${evo?.glasgow || '--'} | RASS: ${evo?.rass || (evo?.is_sedated ? 'SEDADO' : '--')}</td>
                  <td colspan="3" class="bg-header-green label-cell">CARDIOVASC:</td>
                  <td colspan="6" class="value-text uppercase">${evo?.ritmo_cardiaco || '--'} | ${evo?.hemodinamica || '--'} | ${evo?.dvas || '--'}</td>
                </tr>
                <tr class="bg-header-green">
                  <td colspan="3" class="label-cell text-center">MODO/DISP</td>
                  <td colspan="3" class="label-cell text-center">MARCADORES</td>
                  <td colspan="2" class="label-cell text-center">PADRÃO</td>
                  <td colspan="2" class="label-cell text-center">SpO2</td>
                  <td colspan="3" class="label-cell text-center">ESFORÇO</td>
                  <td colspan="5" class="label-cell text-center">AUSCULTA</td>
                </tr>
                <tr>
                  <td colspan="3" class="text-center value-text font-bold">${evo?.modo_vm || (evo?.outro_disp || '--')}</td>
                  <td colspan="3" class="text-center value-text uppercase">${evo?.marcadores_resp || '--'}</td>
                  <td colspan="2" class="text-center value-text uppercase">${evo?.padrao_resp || '--'}</td>
                  <td colspan="2" class="text-center value-text font-bold">${evo?.spo2 || '--'}</td>
                  <td colspan="3" class="text-center value-text uppercase">${evo?.esforco_resp || '--'}</td>
                  <td colspan="5" class="text-center value-text uppercase">${evo?.ausculta_pulmonar || '--'}</td>
                </tr>
                <tr>
                  <td colspan="3" class="bg-header-green label-cell">CAP. FUNCIONAL:</td>
                  <td colspan="6" class="value-text">IMS: ${evo?.ims_score ?? '--'}/10 | MRC: ${evo?.forca_muscular ?? '--'}/60</td>
                  <td colspan="3" class="bg-header-green label-cell">IMAGEM:</td>
                  <td colspan="6" class="value-text uppercase">${evo?.raio_x || '--'}</td>
                </tr>
                <tr><td colspan="18" class="section-header-title">CONDUTA FISIOTERAPEUTICA E EVOLUÇÃO</td></tr>
                <tr>
                  <td colspan="3" class="bg-header-green label-cell">COND. MOTORA:</td>
                  <td colspan="15" class="value-text uppercase">${(evo?.condutas_motoras || []).join(', ') || '--'}</td>
                </tr>
                <tr>
                  <td colspan="3" class="bg-header-green label-cell">COND. RESP:</td>
                  <td colspan="15" class="value-text uppercase">${(evo?.condutas_resp || []).join(', ') || '--'}</td>
                </tr>
                <tr>
                  <td colspan="3" class="bg-yellow-note font-bold label-cell">RELATORIO MATUTINO:</td>
                  <td colspan="15" class="bg-yellow-note value-text uppercase">${evo?.obs_matutino || '--'}</td>
                </tr>
                <tr>
                  <td colspan="3" class="bg-orange-note font-bold label-cell">RELATORIO VESPERTINO:</td>
                  <td colspan="15" class="bg-orange-note value-text uppercase">${evo?.obs_vespertino || '--'}</td>
                </tr>
                <tr>
                  <td colspan="3" class="bg-yellow-note font-bold label-cell">RELATORIO NOTURNO:</td>
                  <td colspan="15" class="bg-yellow-note value-text uppercase">${evo?.obs_noite || '--'}</td>
                </tr>
              </tbody>
            </table>
          </div>
        `;
      };

      let pagesHtml = '';
      for (let i = 0; i < fullPostoData.length; i += 2) {
        const isFirstPage = i === 0;
        const isLastPage = (i + 2) >= fullPostoData.length;
        pagesHtml += `
          <div class="page-break">
            ${isFirstPage ? renderHeader() : ''}
            ${renderPatient(fullPostoData[i], isFirstPage)}
            ${i + 1 < fullPostoData.length ? renderPatient(fullPostoData[i + 1], isFirstPage) : ''}
            ${isLastPage ? `
              <div class="text-center opacity-30 mt-auto pb-2" style="font-size: 7px; font-weight: bold">
                PÁGINA ${(i/2) + 1} • PORTAL UTI PEDIÁTRICA • EMISSÃO: ${new Date().toLocaleString('pt-BR')} • FISIOTERAPEUTA: ${userCrefito}${userFullName}
              </div>
            ` : ''}
          </div>
        `;
      }

      const fullHtml = `
        <!DOCTYPE html>
        <html>
        <head>
          <title>Passagem de Plantão - Posto ${printPosto}</title>
          <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&display=swap" rel="stylesheet">
          <style>${css}</style>
        </head>
        <body>
          <div class="evolution-print-container">
            ${pagesHtml}
          </div>
          <script>window.onload = () => { setTimeout(() => { window.print(); }, 500); };</script>
        </body>
        </html>
      `;

      const printWindow = window.open('', '_blank');
      if (printWindow) {
        printWindow.document.open();
        printWindow.document.write(fullHtml);
        printWindow.document.close();
      } else {
        toast.error("O bloqueador de pop-ups impediu a abertura da página de impressão.");
      }
      
      setShowPrintModal(false);
      setIsPrinting(false);
      if (initialPrintModalOpen) onBack();
    } catch (err) {
      console.error(err);
      toast.error("Erro ao gerar relatório.");
      setIsPrinting(false);
    }
  };

  const handleFinish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatient) return;
    setIsSubmitting(true);
    setErrorMsg(null);
    const now = new Date().toISOString();
    
    // IMPORTANTE: Garantimos que o payload contenha todos os campos exatos da tabela
    const payload = {
      admission_id: selectedPatient.id,
      posto: selectedPatient.posto, // Usa o posto original do paciente
      turno: turnos.join(', '), 
      medico: medico || null, 
      enfermeiro: enfermeiro || null, 
      is_sedated: isSedated === true,
      rass: isSedated ? rass : null, 
      glasgow: !isSedated ? (parseInt(glasgow) || null) : null,
      nivel_independencia: nivelIndependencia, 
      ritmo_cardiaco: ritmoCardiaco, 
      hemodinamica: hemodinamica, 
      dvas: dvas || 'SEM USO DE DVA',
      is_vm: isVM === true, 
      modo_vm: modoVM || null, 
      parametros_vm: parametrosVM || null,
      tipo_via_aerea: isVM ? (tipoViaAerea || 'TOT') : null,
      outro_disp: hasOutroDisp ? qualDisp : (isVM ? null : 'Ar Ambiente'), 
      tqt_ar_ambiente: (!isVM && !hasOutroDisp) ? tqtArAmbiente : false,
      marcadores_resp: marcadoresResp || null,
      padrao_resp: padraoResp, 
      spo2: spo2 || null, 
      esforco_resp: esforcoResp, 
      ausculta_pulmonar: auscultaPulmonar || null,
      exames_imagem: examesImagem || null, 
      raio_x: raioX || null, 
      fss_score: 0,
      ims_score: parseInt(imsScore) || 0,
      forca_muscular: parseInt(mrcScore) || 0, 
      metas_motoras: metasMotoras, 
      metas_resp: metasResp,
      obs_matutino: (obs['Matutino'] && turnos.includes('Matutino')) ? obs['Matutino'] : (obs['Matutino'] || null), 
      obs_vespertino: (obs['Vespertino'] && turnos.includes('Vespertino')) ? obs['Vespertino'] : (obs['Vespertino'] || null),
      obs_noite: (obs['Noturno'] && turnos.includes('Noturno')) ? obs['Noturno'] : (obs['Noturno'] || null),
      /* Fix: Change tre_elegivel variable to treElegivel state variable */
      tre_elegivel: treElegivel, 
      data_tre: dataTre || null, 
      motivo_nao_tre: motivoNaoTre || null,
      fim_vm: fimVM === true, 
      motivo_fim_vm: motivoFimVM || null, 
      falha_extubacao: (falhaExtubacao === true || isFalhaExtubacaoReint === true),
      data_falha_ext: null, 
      motivo_falha_ext: motivoFalhaExt || null,
      houve_aspiracao: houveAspiracao === true || motivoFimVM === 'Extubação acidental',
      data_aspiracao: dataAspiracao || null, 
      desfecho_plantao: desfechoPlantao === 'Nenhum' ? 'CONTINUANTE' : desfechoPlantao,
      data_desfecho: dataDesfecho || null, 
      condutas_motoras: recomendaMotoras, 
      condutas_resp: recomendaResp, 
      created_at: now,
      nova_intubacao: novaIntubacao === true,
      motivo_nova_intubacao: motivoNovaIntubacao || null,
      is_reintubacao: isReintubacao === true,
      motivo_reintubacao: motivoReintubacao || null,
      is_falha_extubacao_reint: isFalhaExtubacaoReint === true
    };

    try {
      await saveEvolution(payload);
      
      // Inativa o paciente se houver desfecho e garante preenchimento da data de desfecho
      if (['Alta', 'Óbito', 'Evasão'].includes(desfechoPlantao)) {
          // Prioriza a data de desfecho selecionada/automática da evolução
          const finalOutcomeDate = dataDesfecho && dataDesfecho.includes('T') ? dataDesfecho : now;
          
          const updatePayload: any = { 
            is_active: false,
            outcome_date: finalOutcomeDate // Garante que o campo outcome_date na tabela admissions seja preenchido
          };

          // Finaliza VM se o desfecho for Óbito
          if (desfechoPlantao === 'Óbito') {
            updatePayload.is_vm = false;
          }

          await updateAdmission(selectedPatient.id, updatePayload);
      }

      if (fimVM === true && (motivoFimVM.includes('Extubação') || motivoFimVM.includes('desmame'))) { 
          await updateAdmission(selectedPatient.id, { data_extubacao: now }); 
      }

      // Limpa o rascunho após salvar com sucesso
      localStorage.removeItem(`evolution_draft_${selectedPatient.id}`);

      setReportText(generateSBAR());
      setShowReport(true);
    } catch (err: any) {
      console.error("Erro capturado no handleFinish:", err);
      let detail = err?.message || 'Verifique os dados informados ou sua conexão.';
      try {
        const parsed = JSON.parse(detail);
        if (parsed?.error) {
          const ctx = parsed.operationType && parsed.path ? ` [${parsed.operationType}: ${parsed.path}]` : '';
          detail = `${parsed.error}${ctx}`;
        }
      } catch {
        // Not JSON
      }
      setErrorMsg(`Erro ao salvar no banco: ${detail}`);
    } finally { setIsSubmitting(false); }
  };

  const generateSBAR = () => {
    const divider = "========================================\n";
    const formattedDataTre = dataTre ? new Date(dataTre + 'T00:00:00').toLocaleDateString('pt-BR') : '';
    let sbar = `EVOLUÇÃO DE FISIOTERAPIA - SBAR\n\n`;
    sbar += `${divider}SITUAÇÃO\n${divider}`;
    sbar += `LEITO: ${selectedPatient?.leito || 'N/I'} | POSTO: ${selectedPatient?.posto} | TURNO: ${turnos.join(', ').toUpperCase()}\n`;
    sbar += `PACIENTE: ${selectedPatient?.patient_name?.toUpperCase() || 'N/I'}\n`;
    sbar += `EQUIPE: Med: ${medico || 'N/I'} | Enf: ${enfermeiro || 'N/I'}\n`;
    sbar += `DIAGNÓSTICO PRINCIPAL:\n${selectedPatient?.diagnostico || 'Não informado'}\n\n`;
    sbar += `${divider}BREVE HISTÓRICO\n${divider}`;
    sbar += `METAS MOTORAS: ${metasMotoras.join(', ') || 'Manutenção'}\n`;
    sbar += `METAS RESP: ${metasResp.join(', ') || 'Higiene brônquica'}\n\n`;
    sbar += `${divider}AVALIAÇÃO CLÍNICA\n${divider}`;
    sbar += isSedated ? `SEDAÇÃO: SIM | RASS: ${rass}\n` : `SEDAÇÃO: NÃO | GLASGOW: ${glasgow}\n`;
    sbar += `CARDIO: Ritmo: ${ritmoCardiaco} | Hemod: ${hemodinamica} | DVA: ${dvas}\n`;
    sbar += `RESPIRATÓRIO:\n`;
    sbar += isVM 
        ? ` - EM VM (${tipoViaAerea || 'TOT'}): ${modoVM} | Params: ${parametrosVM || 'N/I'}\n` 
        : ` - ESPONTÂNEA: ${hasOutroDisp ? qualDisp : 'Ar Ambiente' + (tqtArAmbiente ? ' (Em TQT)' : '')}\n`;
    sbar += ` - SpO2: ${spo2} | Padrão: ${padraoResp}\n`;
    sbar += ` - Ausculta: ${auscultaPulmonar || 'N/I'}\n`;
    sbar += `\nNÍVEL DE INDEPENDÊNCIA: ${nivelIndependencia}\n`;
    sbar += `\n${divider}IMAGENS\n${divider}`;
    sbar += `RAIO-X: ${raioX || 'Sem alterações agudas'}\n`;
    sbar += `OUTROS: ${examesImagem || '-'}\n`;
    sbar += `\n${divider}FUNCIONALIDADE\n${divider}`;
    sbar += `IMS ATUAL: ${imsScore}/10 (${IMS_LABELS[parseInt(imsScore)] || 'N/I'})\n`;
    sbar += `FORÇA MUSCULAR (MRC): ${mrcScore}/60\n`;
    sbar += `\n${divider}OCORRÊNCIAS\n${divider}`;
    if (treElegivel !== null) {
      if (treElegivel) {
        sbar += `TRE: Realizado com Sucesso em ${formattedDataTre}\n`;
      } else {
        if (motivoNaoTre === 'Falha no TRE') {
          sbar += `TRE: Realizado com FALHA\n`;
        } else {
          sbar += `TRE: Não realizado ${motivoNaoTre ? `(${motivoNaoTre})` : ''}\n`;
        }
      }
    }
    if (fimVM) sbar += `EXTUBAÇÃO/FIM VM: Sim - ${motivoFimVM}\n`;
    if (falhaExtubacao || isFalhaExtubacaoReint) sbar += `FALHA DE EXTUBAÇÃO: Sim - ${motivoFalhaExt}\n`;
    if (houveAspiracao || motivoFimVM === 'Extubação acidental') sbar += `EXTUBAÇÃO ACIDENTAL: Sim\n`;
    
    if (novaIntubacao) {
      sbar += `NOVA INTUBAÇÃO: Sim ${motivoNovaIntubacao ? '(' + motivoNovaIntubacao + ')' : ''}\n`;
    }
    if (isReintubacao) {
      sbar += `REINTUBAÇÃO: Sim ${motivoReintubacao ? '(' + motivoReintubacao + ')' : ''}\n`;
      if (isFalhaExtubacaoReint) sbar += `FALHA DE EXTUBAÇÃO RELACIONADA: Sim\n`;
    }

    sbar += `\n${divider}EVOLUÇÃO E CONDUTA\n${divider}`;
    sbar += `OBSERVAÇÕES:\n`;
    turnos.forEach(t => {
      sbar += `[${t.toUpperCase()}]: ${obs[t as keyof typeof obs] || 'Sem intercorrências.'}\n`;
    });
    sbar += `CONDUTA MOTORA: ${recomendaMotoras.join(', ') || 'Posicionamento'}\n`;
    sbar += `CONDUTA RESP: ${recomendaResp.join(', ') || 'Monitorização'}\n`;
    if (desfechoPlantao !== 'Nenhum') {
      const formattedDesfechoDate = dataDesfecho ? (dataDesfecho.includes('T') ? new Date(dataDesfecho).toLocaleString('pt-BR') : dataDesfecho) : 'N/I';
      sbar += `\nDESFECHO FINAL: ${desfechoPlantao.toUpperCase()} em ${formattedDesfechoDate}\n`;
    }
    return sbar;
  };

  const handleNewEvolution = () => {
    setActiveSection('identificacao');
    setIsSubmitting(false);
    setErrorMsg(null);
    setShowReport(false);
    setReportText('');
    setCopied(false);
    setSearchQuery('');
    setSuggestions([]);
    setShowSuggestions(false);
    setSelectedPatient(null);
    setTurnos([]);
    setMedico('');
    setEnfermeiro('');
    setMetasMotoras([]);
    setMetasResp([]);
    setIsSedated(false);
    setRass('');
    setGlasgow('');
    setRitmoCardiaco('SINUSAL');
    setHemodinamica('ESTÁVEL');
    setDvas('SEM USO DE DVA');
    setIsVM(null);
    setModoVM('PCV');
    setParametrosVM('');
    setHasOutroDisp(null);
    setQualDisp('Cateter Nasal');
    setMarcadoresResp('ESTÁVEIS');
    setPadraoResp('EUPNEIA');
    setSpo2('> 95%');
    setEsforcoResp('AUSENTE');
    setAuscultaPulmonar('');
    setExamesImagem('');
    setRaioX('');
    setNivelIndependencia('DEPENDENTE');
    setImsScore('');
    setMrcScore('');
    setObs({ 'Matutino': '', 'Vespertino': '', 'Noturno': '' });
    setTreElegivel(null);
    setDataTre('');
    setMotivoNaoTre('');
    setFimVM(null);
    setMotivoFimVM('');
    setFalhaExtubacao(null);
    setMotivoFalhaExt('');
    setHouveAspiracao(null);
    setDataAspiracao('');
    setDesfechoPlantao('Nenhum');
    setDataDesfecho('');
    setRecomendaMotoras([]);
    setRecomendaResp([]);
    setNovaIntubacao(null);
    setMotivoNovaIntubacao('');
    setIsReintubacao(null);
    setMotivoReintubacao('');
    setIsFalhaExtubacaoReint(null);
    setTipoViaAerea('');
    setTqtArAmbiente(false);
    setShowAllShifts(false);
  };

  const toggleItem = (list: string[], setList: React.Dispatch<React.SetStateAction<string[]>>, item: string) => {
    setList(list.includes(item) ? list.filter(i => i !== item) : [...list, item]);
  };

  const finalMotorConducts = dynamicConducts.filter(c => c.type === 'motora').length > 0 ? dynamicConducts.filter(c => c.type === 'motora').map(c => c.name) : CONDUTAS_MOTORAS;
  const finalRespConducts = dynamicConducts.filter(c => c.type === 'respiratoria').length > 0 ? dynamicConducts.filter(c => c.type === 'respiratoria').map(c => c.name) : CONDUTAS_RESPIRATORIAS;
  const finalMotorGoals = dynamicGoals.filter(g => g.type === 'motora').length > 0 ? dynamicGoals.filter(g => g.type === 'motora').map(g => g.name) : METAS_MOTORAS;
  const finalRespGoals = dynamicGoals.filter(g => g.type === 'respiratoria').length > 0 ? dynamicGoals.filter(g => g.type === 'respiratoria').map(g => g.name) : METAS_RESPIRATORIAS;

  const navItems = [
    { id: 'identificacao', label: 'Identificação', icon: 'fas fa-id-card' },
    { id: 'avaliacao', label: 'Avaliação Clínica', icon: 'fas fa-stethoscope' },
    { id: 'imagens', label: 'Imagens', icon: 'fas fa-x-ray' },
    { id: 'funcionalidade', label: 'Funcionalidade', icon: 'fas fa-running' },
    { id: 'ocorrencias', label: 'Ocorrências', icon: 'fas fa-exclamation-circle' },
    { id: 'periodo', label: 'Turno', icon: 'fas fa-clock' },
    { id: 'recomendacoes', label: 'Condutas', icon: 'fas fa-clipboard-check' }
  ];

  return (
    <div className="flex flex-col h-full animate-fadeIn pb-24 relative font-sans">
      {!showReport ? (
        <>
          <div className="sticky top-0 z-40 space-y-3 mb-8 no-print">
            <div className="flex flex-wrap gap-2 bg-white/40 dark:bg-slate-900/40 p-2 rounded-2xl border border-white/20 dark:border-slate-700/50 backdrop-blur-md">
              {navItems.map(item => (
                <button key={item.id} type="button" onClick={() => setActiveSection(item.id)} className={`flex-1 min-w-[100px] py-3 px-3 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 border-2 ${activeSection === item.id ? 'bg-indigo-600 border-indigo-600 text-white shadow-lg scale-[1.02]' : 'bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:border-indigo-200'}`}>
                  <i className={item.icon}></i> <span className="hidden sm:inline">{item.label}</span>
                </button>
              ))}
            </div>

            {selectedPatient && activeSection !== 'identificacao' && (
              <div className="max-w-5xl mx-auto w-full px-6 py-3 bg-indigo-600 dark:bg-indigo-700 text-white rounded-2xl shadow-xl flex items-center justify-between animate-fadeIn border border-indigo-500/30">
                <div className="flex items-center gap-4">
                  <div className="w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center text-sm">
                    <i className="fas fa-user-injured"></i>
                  </div>
                  <div>
                    <h4 className="font-bold text-xs leading-tight uppercase tracking-wide">{selectedPatient.patient_name}</h4>
                    <p className="text-[9px] font-black text-indigo-100 uppercase tracking-widest mt-0.5">Leito {selectedPatient.leito} • Posto {selectedPatient.posto}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button 
                    type="button" 
                    id="btn-save-draft"
                    onClick={handleSaveDraft}
                    className="flex items-center gap-2 px-4 py-1.5 bg-white/20 hover:bg-white/30 rounded-full border border-white/20 transition-all text-[9px] font-black uppercase tracking-widest"
                  >
                    <i className="fas fa-save"></i>
                    Salvar Rascunho
                  </button>
                  <div className="flex items-center gap-3 px-3 py-1.5 bg-white/10 rounded-full border border-white/10">
                    <i className="fas fa-clock text-[9px] opacity-70"></i>
                    <span className="text-[9px] font-black uppercase tracking-widest">{turnos.join(', ') || 'Turno não definido'}</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          <form onSubmit={handleFinish} className="space-y-10 max-w-5xl mx-auto w-full no-print">
            {activeSection === 'identificacao' && (
              <div className="space-y-6 animate-fadeIn">
                <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-10 border border-slate-200 dark:border-slate-700 shadow-sm">
                  <h3 className="text-xl font-display font-bold text-indigo-600 dark:text-indigo-400 mb-8 flex items-center gap-3">Identificação e Equipe</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
                    <div className="relative">
                      <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-widest mb-2 block">Buscar Paciente</label>
                      <div className="flex gap-4 mb-2 items-center">
                        <button type="button" onClick={() => { setSearchMode('name'); setSearchQuery(''); }} className={`text-[10px] font-bold uppercase tracking-widest ${searchMode === 'name' ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400'}`}>Por Nome</button>
                        <button type="button" onClick={() => { setSearchMode('active'); setSearchQuery(''); }} className={`text-[10px] font-bold uppercase tracking-widest ${searchMode === 'active' ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400'}`}>Ativos no Posto</button>
                        {searchMode === 'active' && (
                          <select 
                            value={internalPosto} 
                            onChange={(e) => setInternalPosto(e.target.value)}
                            className="ml-auto text-[10px] font-bold uppercase tracking-widest bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 outline-none focus:ring-2 focus:ring-indigo-500 text-slate-700 dark:text-slate-300"
                          >
                            <option value="A">Posto A</option>
                            <option value="B">Posto B</option>
                          </select>
                        )}
                      </div>
                      {!selectedPatient ? (
                        <div className="relative">
                          <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="w-full pl-12 pr-4 py-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-bold" placeholder={searchMode === 'name' ? "Nome do paciente..." : "Listando ativos no posto..."} disabled={searchMode === 'active'} />
                          {showSuggestions && suggestions.length > 0 && (
                            <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-2xl shadow-2xl z-50 overflow-hidden">
                              {suggestions.map(p => (
                                <button 
                                  key={p.id} 
                                  type="button" 
                                  onClick={() => {
                                    if (p.is_active === false) {
                                      toast.warning("Este paciente possui um desfecho designado e não pode mais receber evoluções.");
                                      return;
                                    }
                                    setSelectedPatient(p);
                                  }} 
                                  className={`w-full px-5 py-4 text-left border-b dark:border-slate-700 last:border-0 font-bold text-sm ${p.is_active === false ? 'bg-slate-50 text-slate-400 cursor-not-allowed' : 'hover:bg-indigo-50 dark:hover:bg-indigo-900/40 text-slate-800 dark:text-white'}`}
                                >
                                  {p.patient_name} (Leito {p.leito}) {p.is_active === false && <span className="text-[10px] text-rose-500 ml-2 uppercase">[INATIVO]</span>}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="p-5 bg-indigo-50 dark:bg-indigo-900/30 rounded-3xl border border-indigo-100 dark:border-indigo-800 flex flex-col gap-3 relative overflow-hidden group">
                          <div className="flex items-center justify-between">
                            <div>
                              <span className="font-bold text-slate-800 dark:text-white text-lg leading-tight block">{selectedPatient.patient_name}</span>
                              <p className="text-[10px] font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-widest mt-0.5">Leito {selectedPatient.leito} • Posto {selectedPatient.posto}</p>
                            </div>
                            <button type="button" onClick={() => setSelectedPatient(null)} className="w-8 h-8 rounded-full bg-white dark:bg-slate-800 shadow-sm flex items-center justify-center text-rose-500 hover:bg-rose-50 transition-all">
                              <i className="fas fa-times"></i>
                            </button>
                          </div>
                          <div className="pt-3 mt-1 border-t border-indigo-100/50 dark:border-indigo-800/50">
                            <div className="flex gap-2">
                               <i className="fas fa-file-medical-alt text-indigo-400 mt-1 shrink-0"></i>
                               <div>
                                  <p className="text-[9px] font-black text-indigo-400 dark:text-indigo-300 uppercase tracking-tighter mb-0.5">Diagnóstico de Admissão</p>
                                  <p className="text-xs font-bold text-slate-700 dark:text-slate-200 leading-relaxed italic line-clamp-3">{selectedPatient.diagnostico || 'Não informado.'}</p>
                               </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-widest mb-2 block">Turno da Evolução</label>
                      <div className="flex gap-2 bg-slate-100 dark:bg-slate-950 p-1.5 rounded-2xl shadow-inner">
                         {['Matutino', 'Vespertino', 'Noturno'].map(t => (
                            <button key={t} type="button" onClick={() => toggleItem(turnos, setTurnos, t)} className={`flex-1 py-3 rounded-xl font-bold text-[10px] uppercase transition-all ${turnos.includes(t) ? 'bg-white dark:bg-slate-700 shadow-sm text-indigo-600 dark:text-white' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700'}`}>{t}</button>
                         ))}
                      </div>
                    </div>
                  </div>
                  {selectedPatient && (
                    <div className="space-y-8 animate-fadeIn">
                      <div className="flex justify-end">
                        <button 
                          type="button" 
                          id="btn-save-draft-main"
                          onClick={handleSaveDraft}
                          className="flex items-center gap-2 px-6 py-3 bg-amber-500 hover:bg-amber-600 text-white rounded-xl shadow-md transition-all text-[10px] font-black uppercase tracking-widest"
                        >
                          <i className="fas fa-save"></i>
                          Salvar Rascunho
                        </button>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-8 border-t border-slate-100 dark:border-slate-700">
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-widest ml-1">Médico Responsável</label>
                          <select value={medico} onChange={e => setMedico(e.target.value)} className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-2xl text-sm font-bold outline-none text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500">
                            <option value="">{isStaffLoading ? "Carregando..." : doctorsList.length === 0 ? "Nenhum médico cadastrado" : "Selecione um médico..."}</option>
                            {doctorsList.map(doc => <option key={doc.id} value={doc.name}>{doc.name}</option>)}
                          </select>
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-widest ml-1">Enfermeiro Responsável</label>
                          <select value={enfermeiro} onChange={e => setEnfermeiro(e.target.value)} className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-2xl text-sm font-bold outline-none text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500">
                            <option value="">{isStaffLoading ? "Carregando..." : nursesList.length === 0 ? "Nenhum enfermeiro cadastrado" : "Selecione um enfermeiro..."}</option>
                            {nursesList.map(nur => <option key={nur.id} value={nur.name}>{nur.name}</option>)}
                          </select>
                        </div>
                      </div>
                    </div>
                  )}
                  <button type="button" onClick={() => setActiveSection('avaliacao')} className="mt-12 w-full py-4 bg-slate-900 dark:bg-black text-white rounded-2xl font-bold text-xs uppercase shadow-lg hover:bg-slate-800 transition-all disabled:opacity-30 tracking-widest" disabled={!selectedPatient || turnos.length === 0}>Próxima Etapa</button>
                </div>
              </div>
            )}

            {activeSection === 'avaliacao' && (
              <div className="space-y-8 animate-fadeIn">
                <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-10 border border-slate-200 dark:border-slate-700 shadow-sm">
                  <h4 className="text-[11px] font-black text-indigo-500 dark:text-indigo-400 uppercase mb-8 flex items-center gap-2"><i className="fas fa-brain"></i> Avaliação Neurológica</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div>
                       <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase block mb-4">Paciente Sedado?</label>
                       <div className="flex gap-4">
                           <button type="button" onClick={() => setIsSedated(true)} className={`flex-1 py-4 rounded-xl font-bold border-2 transition-all ${isSedated ? 'bg-indigo-600 border-indigo-600 text-white shadow-md' : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'}`}>SIM</button>
                           <button type="button" onClick={() => setIsSedated(false)} className={`flex-1 py-4 rounded-xl font-bold border-2 transition-all ${!isSedated ? 'bg-indigo-600 border-indigo-600 text-white shadow-md' : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'}`}>NÃO</button>
                       </div>
                    </div>
                    <div>
                       {isSedated ? (
                          <div className="space-y-2 animate-fadeIn">
                             <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase">Escala de Sedação (RASS)</label>
                             <select value={rass} onChange={e => setRass(e.target.value)} className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-2xl font-bold outline-none text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500">
                                <option value="">Selecione...</option>
                                <option value="+4 Combativo">+4 Combativo</option>
                                <option value="+3 Muito Agitado">+3 Muito Agitado</option>
                                <option value="+2 Agitado">+2 Agitado</option>
                                <option value="+1 Inquieto">+1 Inquieto</option>
                                <option value="0 Alerta e Calmo">0 Alerta e Calmo</option>
                                <option value="-1 Sonolento">-1 Sonolento</option>
                                <option value="-2 Sedação Leve">-2 Sedação Leve</option>
                                <option value="-3 Sedação Moderada">-3 Sedação Moderada</option>
                                <option value="-4 Sedação Profunda">-4 Sedação Profunda</option>
                                <option value="-5 Não Desperta">-5 Não Desperta</option>
                            </select>
                          </div>
                       ) : (
                          <div className="space-y-2 animate-fadeIn">
                             <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase">Escala de Glasgow</label>
                             <select value={glasgow} onChange={e => setGlasgow(e.target.value)} className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-2xl font-bold outline-none text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500">
                                <option value="">Selecione...</option>
                                {Array.from({length: 13}, (_, i) => 15 - i).map(v => <option key={v} value={`${v}`}>{v} pontos</option>)}
                             </select>
                          </div>
                       )}
                    </div>
                  </div>
                </div>
                
                <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-8 border border-slate-200 dark:border-slate-700 shadow-sm">
                    <h4 className="text-[11px] font-black text-slate-600 dark:text-slate-400 uppercase mb-4">Independência Funcional</h4>
                    <select value={nivelIndependencia} onChange={e => setNivelIndependencia(e.target.value)} className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-2xl font-bold text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-indigo-500">
                        <option value="DEPENDENTE">DEPENDENTE</option>
                        <option value="SEMI-DEPENDENTE">SEMI-DEPENDENTE</option>
                        <option value="INDEPENDENTE">INDEPENDENTE</option>
                    </select>
                </div>

                <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-10 border border-slate-200 dark:border-slate-700 shadow-sm relative z-10">
                  <h4 className="text-[11px] font-black text-rose-500 dark:text-rose-400 uppercase mb-8 flex items-center gap-2"><i className="fas fa-heartbeat"></i> Avaliação Cardiovascular</h4>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div>
                      <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase block mb-2">Ritmo Cardíaco</label>
                      <select value={ritmoCardiaco} onChange={e => setRitmoCardiaco(e.target.value)} className="w-full p-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-xl font-bold text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500">
                        <option value="SINUSAL">SINUSAL</option>
                        <option value="TAQUICARDIA SINUSAL">TAQUICARDIA SINUSAL</option>
                        <option value="BRADICARDIA SINUSAL">BRADICARDIA SINUSAL</option>
                        <option value="FIBRILAÇÃO ATRIAL (FA)">FIBRILAÇÃO ATRIAL (FA)</option>
                        <option value="RITMO DE MARCAPASSO">RITMO DE MARCAPASSO</option>
                        <option value="OUTRO">OUTRO</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase block mb-2">Hemodinâmica</label>
                      <select value={hemodinamica} onChange={e => setHemodinamica(e.target.value)} className="w-full p-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-xl font-bold text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500">
                        <option value="ESTÁVEL">ESTÁVEL</option>
                        <option value="INSTÁVEL">INSTÁVEL</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase block mb-2">Uso de DVA</label>
                      <select value={dvas} onChange={e => setDvas(e.target.value)} className="w-full p-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-xl font-bold text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500">
                        <option value="SEM USO DE DVA">SEM USO DE DVA</option>
                        <option value="NORADRENALINA">NORADRENALINA</option>
                        <option value="DOBUTAMINA">DOBUTAMINA</option>
                        <option value="ADRENALINA">ADRENALINA</option>
                        <option value="VASOPRESSINA">VASOPRESSINA</option>
                        <option value="ASSOCIAÇÃO DE DVAs">ASSOCIAÇÃO DE DVAs</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-10 border border-slate-200 dark:border-slate-700 shadow-sm relative z-20">
                  <h4 className="text-[11px] font-black text-cyan-600 dark:text-cyan-400 uppercase mb-8 flex items-center gap-2"><i className="fas fa-lungs"></i> Avaliação Respiratória</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
                    <div className="relative z-30">
                      <p className="text-sm font-bold text-slate-800 dark:text-white mb-4">Suporte Ventilatório</p>
                      <div className="flex flex-wrap gap-2 pointer-events-auto">
                        <button type="button" onClick={() => {setIsVM(true); setHasOutroDisp(null); setTipoViaAerea('');}} className={`px-6 py-3 rounded-xl border-2 transition-all font-bold text-xs relative z-30 ${isVM === true ? 'bg-cyan-600 border-cyan-600 text-white shadow-lg' : 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-700 text-slate-500 dark:text-slate-400'}`}>Em VM</button>
                        <button type="button" onClick={() => {setIsVM(false); setHasOutroDisp(true); setTipoViaAerea('');}} className={`px-6 py-3 rounded-xl border-2 transition-all font-bold text-xs relative z-30 ${isVM === false && hasOutroDisp ? 'bg-indigo-600 border-indigo-600 text-white shadow-md' : 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-700 text-slate-500 dark:text-slate-400'}`}>Oxigenioterapia</button>
                        <button type="button" onClick={() => {setIsVM(false); setHasOutroDisp(false); setTipoViaAerea('');}} className={`px-6 py-3 rounded-xl border-2 transition-all font-bold text-xs relative z-30 ${isVM === false && !hasOutroDisp ? 'bg-emerald-600 border-emerald-600 text-white shadow-md' : 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-700 text-slate-500 dark:text-slate-400'}`}>Ar Ambiente</button>
                      </div>
                    </div>
                    <div className="space-y-4">
                      {isVM && (
                        <div className="space-y-3 animate-fadeIn">
                           <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase">Via Aérea Invasiva</label>
                           <div className="flex gap-4 mb-3">
                              <button type="button" onClick={() => setTipoViaAerea('TOT')} className={`flex-1 py-2 rounded-xl font-bold text-[10px] border-2 transition-all ${tipoViaAerea === 'TOT' ? 'bg-cyan-600 border-cyan-600 text-white' : 'border-slate-200 dark:border-slate-700 text-slate-500'}`}>TOT</button>
                              <button type="button" onClick={() => setTipoViaAerea('TQT')} className={`flex-1 py-2 rounded-xl font-bold text-[10px] border-2 transition-all ${tipoViaAerea === 'TQT' ? 'bg-cyan-600 border-cyan-600 text-white' : 'border-slate-200 dark:border-slate-700 text-slate-500'}`}>TQT</button>
                           </div>
                           <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase">Modo & Parâmetros</label>
                           <div className="grid grid-cols-2 gap-4">
                            <select value={modoVM} onChange={e => setModoVM(e.target.value)} className="p-4 border border-slate-100 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-900 font-bold text-xs outline-none text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500">
                                <option value="PCV">PCV</option>
                                <option value="VCV">VCV</option>
                                <option value="PSV">PSV</option>
                                <option value="SIMV">SIMV</option>
                                <option value="PRVC">PRVC</option>
                                <option value="HFOV">HFOV</option>
                            </select>
                            <input value={parametrosVM} onChange={e => setParametrosVM(e.target.value)} placeholder="Parâmetros..." className="p-4 border border-slate-100 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-900 text-xs outline-none text-slate-800 dark:text-slate-100 font-bold focus:ring-2 focus:ring-indigo-500" />
                          </div>
                        </div>
                      )}
                      {hasOutroDisp && !isVM && (
                        <div className="space-y-3 animate-fadeIn">
                            <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase">Dispositivo</label>
                            <select value={qualDisp} onChange={e => setQualDisp(e.target.value)} className="w-full p-4 border border-slate-100 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-900 font-bold text-xs outline-none text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500">
                                <option value="Cateter Nasal">Cateter Nasal</option>
                                <option value="Máscara de Reservatório">Máscara de Reservatório</option>
                                <option value="Máscara de Venturi">Máscara de Venturi</option>
                                <option value="Tenda (Oxyhood)">Tenda (Oxyhood)</option>
                                <option value="VNI">VNI (BiPAP/CPAP)</option>
                                <option value="CNAF">Cânula de Alto Fluxo</option>
                                <option value="TQT (O2)">Traqueostomia (Com O2)</option>
                                <option value="TQT (Ar)">Traqueostomia (Ar Ambiente)</option>
                            </select>
                        </div>
                      )}
                      {isVM === false && !hasOutroDisp && (
                        <div className="space-y-3 animate-fadeIn pt-4">
                           <label className="flex items-center gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 cursor-pointer hover:border-emerald-400 transition-all">
                              <input type="checkbox" checked={tqtArAmbiente} onChange={e => setTqtArAmbiente(e.target.checked)} className="w-5 h-5 rounded border-slate-300 dark:border-slate-600 text-emerald-600 focus:ring-emerald-500" />
                              <span className="text-[10px] font-bold text-slate-700 dark:text-slate-200 uppercase tracking-widest">Paciente traqueostomizado? (TQT)</span>
                           </label>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div>
                        <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase mb-2 block">SpO2 (%)</label>
                        <select value={spo2} onChange={e => setSpo2(e.target.value)} className="w-full p-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-xl font-bold text-xs text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-indigo-500">
                            <option value="> 95%">Acima de 95%</option>
                            <option value="92-95%">92% a 95%</option>
                            <option value="90-92%">90% a 92%</option>
                            <option value="< 90%">Abaixo de 90%</option>
                        </select>
                    </div>
                    <div><label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase mb-2 block">Esforço</label><select value={esforcoResp} onChange={e => setEsforcoResp(e.target.value)} className="w-full p-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-xl font-bold text-xs text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-indigo-500"><option value="AUSENTE">AUSENTE</option><option value="LEVE">LEVE</option><option value="MODERADO">MODERADO</option><option value="GRAVE">GRAVE</option></select></div>
                    <div><label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase mb-2 block">Padrão</label><select value={padraoResp} onChange={e => setPadraoResp(e.target.value)} className="w-full p-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-xl font-bold text-xs text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-indigo-500"><option value="EUPNEIA">EUPNEIA</option><option value="TAQUICARDIA">TAQUICARDIA</option><option value="BRADIPNEIA">BRADIPNEIA</option><option value="DISPNEIA">DISPNEIA</option></select></div>
                  </div>
                  <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div><label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase mb-2 block">Ausculta</label><textarea value={auscultaPulmonar} onChange={e => setAuscultaPulmonar(e.target.value)} className="w-full p-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-100 font-bold focus:ring-2 focus:ring-indigo-500" rows={2} placeholder="MV+ s/ RA..." /></div>
                    <div><label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase mb-2 block">Marcadores</label><select value={marcadoresResp} onChange={e => setMarcadoresResp(e.target.value)} className="w-full p-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-xl font-bold text-xs text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-indigo-500"><option value="ESTÁVEIS">ESTÁVEIS</option><option value="INSTÁVEL">INSTÁVEL</option><option value="PIORA CLÍNICA">PIORA CLÍNICA</option><option value="MELHORA">MELHORA</option></select></div>
                  </div>
                </div>
                
                <button type="button" onClick={() => setActiveSection('imagens')} className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold text-xs uppercase shadow-lg hover:bg-indigo-700 transition-all tracking-widest">Próxima Etapa</button>
              </div>
            )}
            
            {activeSection === 'imagens' && (
               <div className="space-y-8 animate-fadeIn">
                 <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-10 border border-slate-200 dark:border-slate-700 shadow-sm">
                    <h4 className="text-[11px] font-black text-slate-600 dark:text-slate-400 uppercase mb-8 flex items-center gap-2"><i className="fas fa-x-ray"></i> Exames de Imagem</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        <div><label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase block mb-2">Raio X de Tórax</label><textarea value={raioX} onChange={e => setRaioX(e.target.value)} className="w-full p-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-100 font-bold outline-none focus:ring-2 focus:ring-indigo-500" rows={5} placeholder="Descreva os achados..." /></div>
                        <div><label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase block mb-2">Outros Exames (TC/USG)</label><textarea value={examesImagem} onChange={e => setExamesImagem(e.target.value)} className="w-full p-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-100 font-bold outline-none focus:ring-2 focus:ring-indigo-500" rows={5} placeholder="Descreva outros exames relevantes..." /></div>
                    </div>
                    <button type="button" onClick={() => setActiveSection('funcionalidade')} className="mt-8 w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold text-xs uppercase shadow-lg hover:bg-indigo-700 transition-all tracking-widest">Próxima Etapa</button>
                 </div>
               </div>
            )}

            {activeSection === 'funcionalidade' && (
               <div className="space-y-8 animate-fadeIn">
                 <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-10 border border-slate-200 dark:border-slate-700 shadow-sm">
                    <h4 className="text-[11px] font-black text-amber-600 dark:text-amber-500 uppercase mb-8 flex items-center gap-2"><i className="fas fa-running"></i> Funcionalidade</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        <div>
                            <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase block mb-2">ICU Mobility Scale (0-10)</label>
                            <select value={imsScore} onChange={e => setImsScore(e.target.value)} className="w-full p-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-xl font-bold text-xs text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-amber-500">
                               <option value="">Selecione o nível de mobilidade...</option>
                               {Object.entries(IMS_LABELS).map(([val, label]) => (
                                 <option key={val} value={val}>{val} - {label}</option>
                               ))}
                            </select>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400 italic mt-2">IMS - Escala validada para ambiente de terapia intensiva.</p>
                        </div>
                        <div>
                            <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase block mb-2">Força Muscular (MRC 0-60)</label>
                            <select value={mrcScore} onChange={e => setMrcScore(e.target.value)} className="w-full p-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-xl font-bold text-xs text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-amber-500">
                                <option value="">Selecione a pontuação total...</option>
                                {Array.from({ length: 13 }, (_, i) => i * 5).map(val => (
                                   <option key={val} value={val.toString()}>{val} pontos</option>
                                ))}
                                <option value="60">60 pontos (Força Normal)</option>
                            </select>
                        </div>
                    </div>
                    <button type="button" onClick={() => setActiveSection('ocorrencias')} className="mt-8 w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold text-xs uppercase shadow-lg hover:bg-indigo-700 transition-all tracking-widest">Próxima Etapa</button>
                 </div>
               </div>
            )}

            {activeSection === 'ocorrencias' && (
               <div className="space-y-8 animate-fadeIn">
                 <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-10 border border-slate-200 dark:border-slate-700 shadow-sm">
                    <h3 className="text-xl font-display font-bold text-rose-600 dark:text-rose-500 mb-10">Ocorrências e Desfechos</h3>
                    <div className="space-y-6">
                        {isVM && desfechoPlantao !== 'Óbito' && (
                          <>
                            <div className="p-6 bg-slate-50 dark:bg-slate-900/50 rounded-3xl border border-slate-100 dark:border-slate-700 animate-fadeIn">
                                <p className="font-bold text-xs uppercase mb-4 text-slate-700 dark:text-slate-200">TRE Realizado?</p>
                                <div className="flex gap-4 mb-4">
                                    <button type="button" onClick={() => { setTreElegivel(true); setDataTre(new Date().toISOString().split('T')[0]); setMotivoNaoTre(''); appendOccurrenceToObs(`- TRE realizado em ${new Date().toLocaleDateString('pt-BR')}`); }} className={`flex-1 py-3 rounded-xl font-bold text-xs border transition-all ${treElegivel === true ? 'bg-emerald-100 dark:bg-emerald-900/40 border-emerald-500 text-emerald-700 dark:text-emerald-400 shadow-sm' : 'bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'}`}>SIM</button>
                                    <button type="button" onClick={() => { setTreElegivel(false); setDataTre(''); appendOccurrenceToObs(`- TRE NÃO realizado.`); }} className={`flex-1 py-3 rounded-xl font-bold text-xs border transition-all ${treElegivel === false ? 'bg-rose-100 dark:bg-rose-900/40 border-rose-500 text-rose-700 dark:text-rose-400 shadow-sm' : 'bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'}`}>NÃO</button>
                                </div>
                                {treElegivel === false && (
                                    <select value={motivoNaoTre} onChange={e => { setMotivoNaoTre(e.target.value); appendOccurrenceToObs(`- TRE NÃO realizado. Motivo: ${e.target.value}`); }} className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-rose-500">
                                        <option value="">Selecione o motivo da não realização...</option>
                                        <option value="Falha no TRE">Falha no TRE (Teste Realizado e Falhou)</option>
                                        <option value="Instabilidade Hemodinâmica">Instabilidade Hemodinâmica</option>
                                        <option value="Sedação Profunda (RASS < -3)">Sedação Profunda (RASS &lt; -3)</option>
                                        <option value="Ausência de Drive Respiratório">Ausência de Drive Respiratório</option>
                                        <option value="Parâmetros Ventilatórios Elevados">Parâmetros Ventilatórios Elevados</option>
                                        <option value="Uso de Bloqueador Neuromuscular">Uso de Bloqueador Neuromuscular</option>
                                        <option value="Piora Clínica nas últimas 24h">Piora Clínica nas últimas 24h</option>
                                        <option value="Piora Radiológica Recente">Piora Radiológica Recente</option>
                                    </select>
                                )}
                            </div>
                            <div className="p-6 bg-slate-50 dark:bg-slate-900/50 rounded-3xl border border-slate-100 dark:border-slate-700 animate-fadeIn">
                                <label className="flex items-center gap-3 cursor-pointer group mb-4">
                                    <input 
                                        type="checkbox" 
                                        checked={fimVM === true} 
                                        onChange={(e) => {
                                            const checked = e.target.checked;
                                            setFimVM(checked);
                                            if (!checked) {
                                                setMotivoFimVM('');
                                            }
                                        }}
                                        className="w-6 h-6 rounded-lg border-slate-300 dark:border-slate-600 text-emerald-600 focus:ring-emerald-500 transition-all"
                                    />
                                    <span className="font-bold text-xs uppercase text-slate-700 dark:text-slate-200 group-hover:text-emerald-600 transition-colors">Houve Extubação/Fim de VM?</span>
                                </label>
                                {fimVM === true && (
                                    <select value={motivoFimVM} onChange={e => { 
                                        const val = e.target.value;
                                        setMotivoFimVM(val); 
                                        appendOccurrenceToObs(`- Extubação/Fim de VM realizada. Motivo: ${val}`); 
                                        if (val === 'Óbito') {
                                            setDesfechoPlantao('Óbito');
                                            setDataDesfecho(new Date().toISOString());
                                        }
                                    }} className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-indigo-500">
                                        <option value="">Selecione o motivo...</option>
                                        <option value="Extubação">Extubação</option>
                                        <option value="Extubação a critério médico">Extubação a critério médico</option>
                                        <option value="Fim de desmame ventilatório">Fim de desmame ventilatório</option>
                                        <option value="Extubação acidental">Extubação acidental</option>
                                        <option value="Óbito">Óbito</option>
                                    </select>
                                )}
                            </div>
                          </>
                        )}
                        {!isVM && (
                          <>
                            {(!isVM && !hasOutroDisp) && (
                                <div className="p-6 bg-slate-50 dark:bg-slate-900/50 rounded-3xl border border-slate-100 dark:border-slate-700 animate-fadeIn mb-6">
                                    <label className="flex items-center gap-3 cursor-pointer group mb-4">
                                        <input 
                                            type="checkbox" 
                                            checked={novaIntubacao === true} 
                                            onChange={(e) => {
                                                const checked = e.target.checked;
                                                setNovaIntubacao(checked);
                                                if (checked) {
                                                    appendOccurrenceToObs("- Nova Intubação realizada.");
                                                } else {
                                                    setMotivoNovaIntubacao('');
                                                }
                                            }}
                                            className="w-6 h-6 rounded-lg border-slate-300 dark:border-slate-600 text-rose-600 focus:ring-rose-500 transition-all"
                                        />
                                        <span className="font-bold text-xs uppercase text-slate-700 dark:text-slate-200 group-hover:text-rose-600 transition-colors">Houve Nova Intubação neste plantão?</span>
                                    </label>
                                    {novaIntubacao === true && (
                                        <div className="space-y-4 animate-fadeIn mb-6">
                                            <select value={motivoNovaIntubacao} onChange={e => { setMotivoNovaIntubacao(e.target.value); appendOccurrenceToObs(`- Motivo da Intubação: ${e.target.value}`); }} className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-rose-500">
                                                <option value="">Selecione o motivo da intubação...</option>
                                                <option value="Insuficiência Respiratória Aguda">Insuficiência Respiratória Aguda</option>
                                                <option value="Rebaixamento de Nível de Consciência">Rebaixamento de Nível de Consciência</option>
                                                <option value="Instabilidade Hemodinâmica">Instabilidade Hemodinâmica</option>
                                                <option value="Proteção de Via Aérea">Proteção de Via Aérea</option>
                                                <option value="Pós-Operatório Imediato">Pós-Operatório Imediato</option>
                                                <option value="Parada Cardiorrespiratória">Parada Cardiorrespiratória</option>
                                                <option value="Outros">Outros</option>
                                            </select>
                                        </div>
                                    )}

                                    <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-700">
                                        <label className="flex items-center gap-3 cursor-pointer group mb-4">
                                            <input 
                                                type="checkbox" 
                                                checked={isReintubacao === true} 
                                                onChange={(e) => {
                                                    const checked = e.target.checked;
                                                    setIsReintubacao(checked);
                                                    if (checked) {
                                                        appendOccurrenceToObs("- Reintubação realizada.");
                                                    } else {
                                                        setMotivoReintubacao('');
                                                    }
                                                }}
                                                className="w-6 h-6 rounded-lg border-slate-300 dark:border-slate-600 text-rose-600 focus:ring-rose-500 transition-all"
                                            />
                                            <span className="font-bold text-xs uppercase text-slate-700 dark:text-slate-200 group-hover:text-rose-600 transition-colors">Houve Reintubação neste plantão?</span>
                                        </label>
                                        {isReintubacao === true && (
                                            <div className="space-y-4 animate-fadeIn">
                                                <select value={motivoReintubacao} onChange={e => { setMotivoReintubacao(e.target.value); appendOccurrenceToObs(`- Motivo da Reintubação: ${e.target.value}`); }} className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-rose-500">
                                                    <option value="">Selecione o motivo da reintubação...</option>
                                                    <option value="Obstrução VAS (Estridor/Edema)">Obstrução VAS (Estridor/Edema)</option>
                                                    <option value="Excesso de Secreção">Excesso de Secreção</option>
                                                    <option value="Fadiga Muscular">Fadiga Muscular</option>
                                                    <option value="Troca Gasosa Inadequada">Troca Gasosa Inadequada</option>
                                                    <option value="Instabilidade Hemodinâmica">Instabilidade Hemodinâmica</option>
                                                    <option value="Rebaixamento de Nível de Consciência">Rebaixamento de Nível de Consciência</option>
                                                    <option value="Outros">Outros</option>
                                                </select>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                            <div className="p-6 bg-slate-50 dark:bg-slate-900/50 rounded-3xl border border-slate-100 dark:border-slate-700 animate-fadeIn">
                                <p className="font-bold text-xs uppercase mb-4 text-slate-700 dark:text-slate-200">Falha de Extubação?</p>
                                <div className="flex gap-4 mb-4">
                                    <button type="button" onClick={() => { setFalhaExtubacao(true); setMotivoFalhaExt(''); }} className={`flex-1 py-3 rounded-xl font-bold text-xs border transition-all ${falhaExtubacao === true ? 'bg-rose-100 dark:bg-rose-900/40 border-rose-500 text-rose-700 dark:text-rose-400 shadow-sm' : 'bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'}`}>SIM</button>
                                    <button type="button" onClick={() => { setFalhaExtubacao(false); setMotivoFalhaExt(''); }} className={`flex-1 py-3 rounded-xl font-bold text-xs border transition-all ${falhaExtubacao === false ? 'bg-emerald-100 dark:bg-emerald-900/40 border-emerald-500 text-emerald-700 dark:text-emerald-400 shadow-sm' : 'bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'}`}>NÃO</button>
                                </div>
                                {falhaExtubacao === true && (
                                    <select value={motivoFalhaExt} onChange={e => { setMotivoFalhaExt(e.target.value); appendOccurrenceToObs(`- FALHA DE EXTUBAÇÃO. Motivo: ${e.target.value}`); }} className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-rose-500">
                                        <option value="">Selecione o motivo da falha...</option>
                                        <option value="Obstrução VAS (Estridor/Edema)">Obstrução VAS (Estridor/Edema)</option>
                                        <option value="Excesso de Secreção">Excesso de Secreção</option>
                                        <option value="Fadiga Muscular">Fadiga Muscular</option>
                                        <option value="Troca Gasosa Inadequada">Troca Gasosa Inadequada</option>
                                        <option value="Instabilidade Hemodinâmica">Instabilidade Hemodinâmica</option>
                                        <option value="Rebaixamento de Nível de Consciência">Rebaixamento de Nível de Consciência</option>
                                    </select>
                                )}
                            </div>
                          </>
                        )}
                        <div className="p-6 bg-slate-100 dark:bg-slate-950 rounded-3xl mt-6 animate-fadeIn shadow-inner">
                            <p className="font-bold text-sm uppercase tracking-widest text-slate-700 dark:text-slate-200 mb-4">Desfecho Geral do Plantão</p>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                                {(['Nenhum', 'Alta', 'Evasão', 'Óbito'] as const).map(d => (
                                <button key={d} type="button" onClick={() => {
                                  setDesfechoPlantao(d); 
                                  setDataDesfecho(d === 'Nenhum' ? '' : new Date().toISOString());
                                  if (d === 'Óbito') {
                                    setFimVM(true);
                                    setMotivoFimVM('Óbito');
                                  } else if (motivoFimVM === 'Óbito') {
                                    setFimVM(false);
                                    setMotivoFimVM('');
                                  }
                                }} className={`py-4 rounded-2xl font-black text-[10px] uppercase border-2 transition-all ${desfechoPlantao === d ? 'bg-indigo-600 border-indigo-600 text-white shadow-lg' : 'bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'}`}>{d === 'Nenhum' ? 'CONTINUANTE' : d}</button>
                                ))}
                            </div>
                            {desfechoPlantao !== 'Nenhum' && (
                              <div className="mt-6 p-6 bg-white dark:bg-slate-900 rounded-3xl border border-indigo-100 dark:border-indigo-800 animate-fadeIn shadow-sm">
                                  <div className="flex items-center gap-3 mb-4">
                                      <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 flex items-center justify-center text-sm">
                                          <i className="fas fa-calendar-check"></i>
                                      </div>
                                      <label className="text-[10px] font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-widest">Data e Hora do Desfecho</label>
                                  </div>
                                  <input 
                                      type="datetime-local" 
                                      value={dataDesfecho ? (dataDesfecho.includes('T') ? new Date(new Date(dataDesfecho).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '') : ''} 
                                      onChange={e => {
                                          const val = e.target.value;
                                          if (val) {
                                              setDataDesfecho(new Date(val).toISOString());
                                          }
                                      }}
                                      className="w-full p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-bold text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                                  />
                                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-3 font-medium italic">A data foi preenchida automaticamente com o horário atual, mas você pode ajustá-la se necessário.</p>
                              </div>
                            )}
                        </div>
                    </div>
                    <button type="button" onClick={() => setActiveSection('periodo')} className="mt-12 w-full py-4 bg-rose-600 text-white rounded-2xl font-bold text-xs uppercase shadow-lg hover:bg-rose-700 transition-all tracking-widest">Próxima Etapa</button>
                 </div>
               </div>
            )}

            {activeSection === 'periodo' && (
              <div className="space-y-8 animate-fadeIn">
                <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-10 border border-slate-200 dark:border-slate-700 shadow-sm">
                  <div className="flex items-center justify-between mb-8">
                    <h4 className="text-[10px] font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-widest">
                       Relatório do Turno
                    </h4>
                    <button 
                      type="button" 
                      onClick={() => setShowAllShifts(!showAllShifts)}
                      className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-tighter transition-all flex items-center gap-2 border ${showAllShifts ? 'bg-indigo-600 border-indigo-600 text-white shadow-lg' : 'bg-slate-100 dark:bg-slate-700 border-slate-200 dark:border-slate-600 text-indigo-600 dark:text-indigo-400 hover:border-indigo-200'}`}
                    >
                      <i className={showAllShifts ? "fas fa-th-list" : "fas fa-layer-group"}></i> 
                      {showAllShifts ? "Voltar para Turno Único" : "Preencher Todos os Turnos"}
                    </button>
                  </div>

                  {showAllShifts ? (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-fadeIn">
                      {['Matutino', 'Vespertino', 'Noturno'].map(t => (
                        <div key={t} className="space-y-3">
                          <div className="flex items-center justify-between px-2">
                            <label className="text-[10px] font-black text-indigo-500 dark:text-indigo-400 uppercase tracking-widest flex items-center gap-2">
                              {t}
                            </label>
                            {turnos.includes(t) && <span className="text-[8px] font-bold bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-300 px-2 py-0.5 rounded-full uppercase">Selecionado</span>}
                          </div>
                          <textarea 
                            value={obs[t as keyof typeof obs] || ''} 
                            onChange={e => setObs({...obs, [t]: e.target.value})} 
                            rows={10} 
                            className="w-full p-6 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-[1.5rem] text-sm outline-none resize-none text-slate-800 dark:text-slate-100 font-bold placeholder:text-slate-400 focus:ring-2 focus:ring-indigo-500 transition-all" 
                            placeholder={`Evolução ${t.toLowerCase()}...`} 
                          />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="space-y-4 animate-fadeIn">
                      <div className="flex items-center gap-2 mb-2 px-2">
                         <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Turnos Selecionados:</span>
                         <span className="text-sm font-bold text-indigo-600 dark:text-indigo-400">{turnos.join(', ') || 'Nenhum'}</span>
                      </div>
                      {turnos.length > 0 ? (
                        <div className="space-y-4">
                          {turnos.map(t => (
                            <div key={t} className="space-y-2">
                              <label className="text-[10px] font-black text-indigo-500 dark:text-indigo-400 uppercase tracking-widest px-2 flex items-center gap-2">
                                {t}
                              </label>
                              <textarea 
                                value={obs[t as keyof typeof obs] || ''} 
                                onChange={e => setObs({...obs, [t]: e.target.value})} 
                                rows={6} 
                                className="w-full p-6 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-[1.5rem] text-sm outline-none resize-none text-slate-800 dark:text-slate-100 font-bold placeholder:text-slate-400 focus:ring-2 focus:ring-indigo-500 transition-all" 
                                placeholder={`Ocorrências detalhadas do plantão ${t.toLowerCase()}...`} 
                              />
                            </div>
                          ))}
                        </div>
                      ) : (
                        <textarea 
                          className="w-full p-8 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-[2rem] text-sm outline-none resize-none text-slate-800 dark:text-slate-100 font-bold placeholder:text-slate-400 focus:ring-2 focus:ring-indigo-500 transition-all" 
                          placeholder="Selecione um turno na Identificação primeiro." 
                          disabled={true}
                        />
                      )}
                    </div>
                  )}
                  
                  <button type="button" onClick={() => setActiveSection('recomendacoes')} className="mt-8 w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold text-xs uppercase shadow-lg hover:bg-indigo-700 transition-all tracking-widest">Próxima Etapa</button>
                </div>
              </div>
            )}

            {activeSection === 'recomendacoes' && (
              <div className="space-y-10 animate-fadeIn">
                <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-10 border border-slate-200 dark:border-slate-700 shadow-sm">
                  <h3 className="text-xl font-display font-bold text-emerald-600 dark:text-emerald-500 mb-10">Condutas Aplicadas</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-12 mb-12">
                    <div className="space-y-4">
                      <h4 className="text-[10px] font-black text-amber-600 dark:text-amber-400 uppercase px-4 py-2 bg-amber-50 dark:bg-amber-900/30 rounded-lg w-fit">Metas Motoras</h4>
                      <div className="space-y-2">
                        {finalMotorGoals.map(m => (
                          <label key={m} className={`flex items-center gap-3 p-4 rounded-xl border transition-all cursor-pointer ${metasMotoras.includes(m) ? 'bg-amber-50/50 dark:bg-amber-900/40 border-amber-400 dark:border-amber-600' : 'bg-slate-50 dark:bg-slate-900 border-transparent'}`}>
                            <input type="checkbox" checked={metasMotoras.includes(m)} onChange={() => toggleItem(metasMotoras, setMetasMotoras, m)} className="w-5 h-5 rounded border-slate-300 dark:border-slate-600 text-amber-600" />
                            <span className="text-sm font-bold text-slate-800 dark:text-slate-200">{m}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-4">
                      <h4 className="text-[10px] font-black text-emerald-600 dark:text-emerald-400 uppercase px-4 py-2 bg-emerald-50 dark:bg-emerald-900/30 rounded-lg w-fit">Metas Respiratórias</h4>
                      <div className="space-y-2">
                        {finalRespGoals.map(m => (
                          <label key={m} className={`flex items-center gap-3 p-4 rounded-xl border transition-all cursor-pointer ${metasResp.includes(m) ? 'bg-emerald-50/50 dark:bg-amber-900/40 border-amber-400 dark:border-amber-600' : 'bg-slate-50 dark:bg-slate-900 border-transparent'}`}>
                            <input type="checkbox" checked={metasResp.includes(m)} onChange={() => toggleItem(metasResp, setMetasResp, m)} className="w-5 h-5 rounded border-slate-300 dark:border-slate-600 text-emerald-600" />
                            <span className="text-sm font-bold text-slate-800 dark:text-slate-200">{m}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-12 mb-12 pt-8 border-t border-slate-100 dark:border-slate-800">
                    <div className="space-y-4">
                      <h4 className="text-[10px] font-black text-indigo-600 dark:text-indigo-400 uppercase px-4 py-2 bg-indigo-50 dark:bg-indigo-900/30 rounded-lg w-fit">Fisioterapia Motora Aplicada</h4>
                      <div className="space-y-2">
                        {finalMotorConducts.map(c => (
                          <label key={c} className={`flex items-center gap-3 p-4 rounded-xl border transition-all cursor-pointer ${recomendaMotoras.includes(c) ? 'bg-indigo-50/50 dark:bg-indigo-900/40 border-indigo-400 dark:border-indigo-600' : 'bg-slate-50 dark:bg-slate-900 border-transparent'}`}>
                            <input type="checkbox" checked={recomendaMotoras.includes(c)} onChange={() => toggleItem(recomendaMotoras, setRecomendaMotoras, c)} className="w-5 h-5 rounded border-slate-300 dark:border-slate-600 text-indigo-600" />
                            <span className="text-sm font-bold text-slate-800 dark:text-slate-200">{c}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-4">
                      <h4 className="text-[10px] font-black text-cyan-600 dark:text-cyan-400 uppercase px-4 py-2 bg-cyan-50 dark:bg-cyan-900/30 rounded-lg w-fit">Fisioterapia Respiratória Aplicada</h4>
                      <div className="space-y-2">
                        {finalRespConducts.map(c => (
                          <label key={c} className={`flex items-center gap-3 p-4 rounded-xl border transition-all cursor-pointer ${recomendaResp.includes(c) ? 'bg-cyan-50/50 dark:bg-cyan-900/40 border-cyan-400 dark:border-cyan-600' : 'bg-slate-50 dark:bg-slate-900 border-transparent'}`}>
                            <input type="checkbox" checked={recomendaResp.includes(c)} onChange={() => toggleItem(recomendaResp, setRecomendaResp, c)} className="w-5 h-5 rounded border-slate-300 dark:border-slate-600 text-cyan-600" />
                            <span className="text-sm font-bold text-slate-800 dark:text-slate-200">{c}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  </div>
                  {errorMsg && <div className="p-4 bg-rose-50 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400 rounded-xl font-bold text-center mb-4 border border-rose-100 dark:border-rose-900">{errorMsg}</div>}
                  <div className="flex items-center justify-end gap-6 mt-12 pt-8 border-t border-slate-100 dark:border-slate-700">
                    <button type="button" onClick={onBack} className="px-10 py-4 text-slate-500 dark:text-slate-400 font-bold text-xs uppercase hover:bg-slate-100 dark:hover:bg-slate-700 rounded-2xl transition-all">Descartar</button>
                    <button type="submit" disabled={isSubmitting || !selectedPatient || turnos.length === 0} className="px-16 py-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-bold text-xs uppercase tracking-[0.2em] shadow-xl flex items-center gap-4 active:scale-95 disabled:opacity-30 transition-all">
                      {isSubmitting ? <i className="fas fa-circle-notch fa-spin"></i> : <i className="fas fa-cloud-upload-alt"></i>} Finalizar e Gerar SBAR
                    </button>
                  </div>
                </div>
              </div>
            )}
          </form>
        </>
      ) : (
        <div className="flex flex-col h-full animate-fadeIn pb-10">
          <div className="max-w-4xl mx-auto w-full space-y-8">
            <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-10 border border-slate-200 dark:border-slate-700 shadow-2xl relative overflow-hidden">
              <div className="flex items-center justify-between mb-8">
                <div><h2 className="text-2xl font-display font-bold text-slate-800 dark:text-white">Relatório Gerado</h2><p className="text-xs text-slate-500 dark:text-slate-400 font-bold mt-2 uppercase tracking-widest font-sans">SBAR Pronto para Cópia</p></div>
                <div className="w-14 h-14 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-2xl flex items-center justify-center text-2xl"><i className="fas fa-clipboard-check"></i></div>
              </div>
              <div className="relative group">
                <pre className="w-full p-8 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-3xl text-[13px] font-mono font-bold leading-relaxed text-slate-800 dark:text-slate-200 overflow-x-auto whitespace-pre-wrap max-h-[600px]">{reportText}</pre>
                <button onClick={() => { navigator.clipboard.writeText(reportText); setCopied(true); setTimeout(() => setCopied(false), 2000); }} className={`absolute top-4 right-4 px-6 py-3 rounded-xl font-bold text-xs uppercase transition-all shadow-lg ${copied ? 'bg-emerald-50 text-white' : 'bg-indigo-600 text-white hover:bg-indigo-700'}`}>{copied ? <><i className="fas fa-check mr-2"></i> Copiado!</> : <><i className="fas fa-copy mr-2"></i> Copiar SBAR</>}</button>
              </div>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 mt-8 pt-8 border-t border-slate-100 dark:border-slate-700">
                <button onClick={handleNewEvolution} className="py-4 bg-indigo-600 text-white rounded-2xl font-bold text-[11px] uppercase hover:bg-indigo-700 transition-all shadow-lg font-sans flex items-center justify-center gap-2">
                   <i className="fas fa-plus-circle"></i> Nova Evolução
                </button>
                <button onClick={() => setShowReport(false)} className="py-4 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-white rounded-2xl font-bold text-[11px] uppercase hover:bg-slate-50 transition-all flex items-center justify-center gap-2 font-sans">
                   <i className="fas fa-pen"></i> Editar
                </button>
                <button onClick={() => setShowPrintModal(true)} className="py-4 bg-amber-500 text-white rounded-2xl font-bold text-[11px] uppercase hover:bg-amber-600 transition-all shadow-lg font-sans flex items-center justify-center gap-2">
                   <i className="fas fa-print"></i> imprimir passagem de plantão
                </button>
                <button onClick={onBack} className="py-4 bg-slate-900 dark:bg-black text-white rounded-2xl font-bold text-[11px] uppercase hover:bg-slate-800 transition-all font-sans flex items-center justify-center gap-2">
                   <i className="fas fa-home"></i> Menu Principal
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Impressão por Posto */}
      {showPrintModal && createPortal(
        <div className="fixed inset-0 z-[10000] flex items-center justify-center p-6 bg-slate-900/80 backdrop-blur-sm no-print">
          <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] p-10 max-w-md w-full shadow-2xl animate-fadeIn border border-white/20">
            <h3 className="text-2xl font-display font-bold mb-6 text-slate-800 dark:text-white">Passagem de Plantão</h3>
            <p className="text-sm text-slate-500 mb-8">Selecione o posto para gerar o relatório completo com as observações de todos os turnos do dia.</p>
            
            <div className="grid grid-cols-2 gap-4 mb-10">
              {['A', 'B'].map(p => (
                <button 
                  key={p} 
                  onClick={() => setPrintPosto(p)}
                  className={`py-5 rounded-2xl font-black transition-all border-2 ${printPosto === p ? 'bg-indigo-600 border-indigo-600 text-white shadow-lg' : 'bg-slate-50 dark:bg-slate-800 border-transparent text-slate-500 hover:border-indigo-200'}`}
                >
                  Posto {p}
                </button>
              ))}
            </div>

            <div className="flex gap-4">
              <button 
                onClick={() => {
                  setShowPrintModal(false);
                  if (initialPrintModalOpen) onBack();
                }}
                className="flex-1 py-4 text-slate-500 font-bold text-xs uppercase hover:bg-slate-100 rounded-2xl transition-all"
              >
                Cancelar
              </button>
              <button 
                onClick={handleBatchPrint}
                disabled={!printPosto || isPrinting}
                className="flex-2 px-8 py-4 bg-indigo-600 text-white rounded-2xl font-bold text-xs uppercase tracking-widest shadow-xl hover:bg-indigo-700 disabled:opacity-30 flex items-center justify-center gap-2"
              >
                {isPrinting ? <i className="fas fa-circle-notch fa-spin"></i> : <i className="fas fa-file-pdf"></i>}
                Gerar PDF
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

export default EvolutionView;