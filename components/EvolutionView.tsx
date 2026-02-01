
import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { fetchAdmissions, saveEvolution, fetchStaffCatalog, fetchConducts, fetchLastEvolution, updateAdmission, fetchGoals } from '../services/api';
import { CONDUTAS_MOTORAS, CONDUTAS_RESPIRATORIAS, METAS_MOTORAS, METAS_RESPIRATORIAS } from '../constants';

interface Props {
  posto: 'A' | 'B';
  onBack: () => void;
  userRole?: 'admin' | 'user';
}

const EvolutionView: React.FC<Props> = ({ posto, onBack, userRole }) => {
  const [activeSection, setActiveSection] = useState<string>('identificacao');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [obsTab, setObsTab] = useState<'Dia' | 'Noite'>('Dia');
  
  const [showReport, setShowReport] = useState(false);
  const [reportText, setReportText] = useState('');
  const [copied, setCopied] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState<any | null>(null);
  const [turno, setTurno] = useState('');

  const [doctorsList, setDoctorsList] = useState<any[]>([]);
  const [nursesList, setNursesList] = useState<any[]>([]);
  const [dynamicConducts, setDynamicConducts] = useState<any[]>([]);
  const [dynamicGoals, setDynamicGoals] = useState<any[]>([]);
  const [isStaffLoading, setIsStaffLoading] = useState(false);

  // Form States - Inicializados vazios, preenchidos por fetchLastEvolution
  const [medico, setMedico] = useState('');
  const [enfermeiro, setEnfermeiro] = useState('');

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
  const [currentFss, setCurrentFss] = useState(''); // Trocado IMS por FSS
  const [mrcScore, setMrcScore] = useState(''); 

  const [obs, setObs] = useState({ 'Dia': '', 'Noite': '' });

  const [treElegivel, setTreElegivel] = useState<boolean | null>(null);
  const [dataTre, setDataTre] = useState('');
  const [motivoNaoTre, setMotivoNaoTre] = useState('');
  const [fimVM, setFimVM] = useState<boolean | null>(null);
  const [motivoFimVM, setMotivoFimVM] = useState('');
  const [falhaExtubacao, setFalhaExtubacao] = useState<boolean | null>(null);
  const [dataFalhaExt] = useState(''); // Placeholder for actual state
  const [motivoFalhaExt, setMotivoFalhaExt] = useState('');
  const [houveAspiracao, setHouveAspiracao] = useState<boolean | null>(null); 
  const [dataAspiracao, setDataAspiracao] = useState('');

  const [desfechoPlantao, setDesfechoPlantao] = useState<'Nenhum' | 'Alta' | 'Evasão' | 'Óbito'>('Nenhum');
  const [dataDesfecho, setDataDesfecho] = useState('');

  const [recomendaMotoras, setRecomendaMotoras] = useState<string[]>([]);
  const [recomendaResp, setRecomendaResp] = useState<string[]>([]);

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

  // Busca Inteligente de Paciente
  useEffect(() => {
    const handler = setTimeout(async () => {
      if (searchQuery.length > 2 && !selectedPatient) {
        const data = await fetchAdmissions(searchQuery);
        setSuggestions(data || []);
        setShowSuggestions(true);
      } else {
        setSuggestions([]);
        setShowSuggestions(false);
      }
    }, 300);
    return () => clearTimeout(handler);
  }, [searchQuery, selectedPatient]);

  // Carregamento Automático da Última Evolução
  useEffect(() => {
    if (selectedPatient) {
      const fillForm = async () => {
        try {
          const lastEvo = await fetchLastEvolution(selectedPatient.id);
          if (lastEvo) {
            // Equipe
            setMedico(lastEvo.medico || '');
            setEnfermeiro(lastEvo.enfermeiro || '');

            // Neuro
            setIsSedated(lastEvo.is_sedated);
            if (lastEvo.is_sedated) setRass(lastEvo.rass || '');
            else setGlasgow(lastEvo.glasgow ? String(lastEvo.glasgow) : '');
            setNivelIndependencia(lastEvo.nivel_independencia || 'DEPENDENTE');

            // Cardio
            setRitmoCardiaco(lastEvo.ritmo_cardiaco || 'SINUSAL');
            setHemodinamica(lastEvo.hemodinamica || 'ESTÁVEL');
            setDvas(lastEvo.dvas || 'SEM USO DE DVA');

            // Respiratório
            setIsVM(lastEvo.is_vm);
            if (lastEvo.is_vm) {
               setModoVM(lastEvo.modo_vm || 'PCV');
               setParametrosVM(lastEvo.parametros_vm || '');
               setHasOutroDisp(null);
            } else {
               const dispositivo = lastEvo.outro_disp;
               if (!dispositivo || dispositivo === 'Ar Ambiente' || dispositivo === 'null') {
                  setHasOutroDisp(false);
                  setQualDisp('Cateter Nasal'); // default reset
               } else {
                  setHasOutroDisp(true);
                  setQualDisp(dispositivo);
               }
            }
            
            setSpo2(lastEvo.spo2 || '> 95%');
            setPadraoResp(lastEvo.padrao_resp || 'EUPNEIA');
            setEsforcoResp(lastEvo.esforco_resp || 'AUSENTE');
            setAuscultaPulmonar(lastEvo.ausculta_pulmonar || '');
            setMarcadoresResp(lastEvo.marcadores_resp || 'ESTÁVEIS');

            // Imagem e Funcional (Muitas vezes se repetem até novo exame)
            setExamesImagem(lastEvo.exames_imagem || '');
            setRaioX(lastEvo.raio_x || '');
            // Carrega fss_score ou ims_score mapeado
            setCurrentFss(lastEvo.fss_score !== null ? String(lastEvo.fss_score) : (lastEvo.ims_score !== null ? String(lastEvo.ims_score) : ''));
            setMrcScore(lastEvo.forca_muscular !== null ? String(lastEvo.forca_muscular) : '');

            // Metas (Continuidade do cuidado)
            setMetasMotoras(lastEvo.metas_motoras || []);
            setMetasResp(lastEvo.metas_resp || []);
            
            // Condutas
            setRecomendaMotoras(lastEvo.condutas_motoras || []);
            setRecomendaResp(lastEvo.condutas_resp || []);

            // Ocorrências e Obs são do plantão ATUAL
            setObs({ 'Dia': '', 'Noite': '' });
            setTreElegivel(null);
            setFimVM(null);
            setFalhaExtubacao(null);
            setHouveAspiracao(null);
            setDesfechoPlantao('Nenhum');
          }
        } catch (err) {
          console.error("Erro ao carregar evolução anterior:", err);
        }
      };
      fillForm();
    }
  }, [selectedPatient]);

  const generateSBAR = () => {
    const divider = "========================================\n";
    const formattedDataTre = dataTre ? new Date(dataTre + 'T00:00:00').toLocaleDateString('pt-BR') : '';
    let sbar = `EVOLUÇÃO DE FISIOTERAPIA - SBAR\n\n`;
    sbar += `${divider}SITUAÇÃO\n${divider}`;
    sbar += `LEITO: ${selectedPatient?.leito || 'N/I'} | TURNO: ${turno.toUpperCase()}\n`;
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
        ? ` - EM VM: ${modoVM} | Params: ${parametrosVM || 'N/I'}\n` 
        : ` - ESPONTÂNEA: ${hasOutroDisp ? qualDisp : 'Ar Ambiente'}\n`;
    sbar += ` - SpO2: ${spo2} | Padrão: ${padraoResp}\n`;
    sbar += ` - Ausculta: ${auscultaPulmonar || 'N/I'}\n`;
    
    sbar += `\nNÍVEL DE INDEPENDÊNCIA: ${nivelIndependencia}\n`;
    
    sbar += `\n${divider}IMAGENS\n${divider}`;
    sbar += `RAIO-X: ${raioX || 'Sem alterações agudas'}\n`;
    sbar += `OUTROS: ${examesImagem || '-'}\n`;

    sbar += `\n${divider}FUNCIONALIDADE\n${divider}`;
    sbar += `FSS ATUAL: ${currentFss}/30\n`;
    sbar += `FORÇA MUSCULAR (MRC): ${mrcScore}/60\n`;

    sbar += `\n${divider}OCORRÊNCIAS\n${divider}`;
    if (treElegivel !== null) {
      sbar += `TRE: ${treElegivel ? 'Realizado em ' + formattedDataTre : 'Não realizado'} ${motivoNaoTre ? `(${motivoNaoTre})` : ''}\n`;
    }
    if (fimVM) sbar += `EXTUBAÇÃO/FIM VM: Sim - ${motivoFimVM}\n`;
    if (falhaExtubacao) sbar += `FALHA DE EXTUBAÇÃO: Sim - ${motivoFalhaExt}\n`;
    if (houveAspiracao) sbar += `EXTUBAÇÃO ACIDENTAL: Sim\n`;

    sbar += `\n${divider}EVOLUÇÃO E CONDUTA\n${divider}`;
    sbar += `OBSERVAÇÕES: ${obs[turno as 'Dia'|'Noite'] || 'Sem intercorrências.'}\n`;
    sbar += `CONDUTA MOTORA: ${recomendaMotoras.join(', ') || 'Posicionamento'}\n`;
    sbar += `CONDUTA RESP: ${recomendaResp.join(', ') || 'Monitorização'}\n`;
    
    if (desfechoPlantao !== 'Nenhum') sbar += `\nDESFECHO FINAL: ${desfechoPlantao.toUpperCase()} em ${dataDesfecho}\n`;
    
    return sbar;
  };

  const handleFinish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatient) return;
    setIsSubmitting(true);
    setErrorMsg(null);
    
    const now = new Date().toISOString();

    const payload = {
      admission_id: selectedPatient.id,
      posto, 
      turno, 
      medico: medico || null, 
      enfermeiro: enfermeiro || null, 
      is_sedated: isSedated === true,
      rass: isSedated ? rass : null,
      glasgow: !isSedated ? (parseInt(glasgow) || null) : null,
      nivel_independencia: nivelIndependencia,
      ritmo_cardiaco: ritmoCardiaco,
      hemodinamica, 
      dvas: dvas || 'SEM USO DE DVA', 
      is_vm: isVM === true, 
      modo_vm: modoVM || null, 
      parametros_vm: parametrosVM || null,
      outro_disp: hasOutroDisp ? qualDisp : (isVM ? null : 'Ar Ambiente'), 
      marcadores_resp: marcadoresResp || null,
      padrao_resp: padraoResp, 
      spo2: spo2 || null, 
      esforco_resp: esforcoResp, 
      ausculta_pulmonar: auscultaPulmonar || null,
      exames_imagem: examesImagem || null, 
      raio_x: raioX || null,
      fss_score: parseInt(currentFss) || 0, // Enviando como fss_score
      forca_muscular: parseInt(mrcScore) || 0,
      metas_motoras: metasMotoras, 
      metas_resp: metasResp,
      obs_manha: turno === 'Dia' ? obs['Dia'] : null, 
      obs_noite: turno === 'Noite' ? obs['Noite'] : null,
      tre_elegivel: treElegivel === true, 
      data_tre: dataTre || null, 
      motivo_nao_tre: motivoNaoTre || null,
      fim_vm: fimVM === true, 
      motivo_fim_vm: motivoFimVM || null, 
      falha_extubacao: falhaExtubacao === true, 
      data_falha_ext: null, 
      motivo_falha_ext: motivoFalhaExt || null, 
      houve_aspiracao: houveAspiracao === true, 
      data_aspiracao: dataAspiracao || null,
      desfecho_plantao: desfechoPlantao === 'Nenhum' ? 'CONTINUANTE' : desfechoPlantao, 
      data_desfecho: dataDesfecho || null,
      condutas_motoras: recomendaMotoras, 
      condutas_resp: recomendaResp, 
      created_at: now
    };

    try {
      // Salva a evolução
      await saveEvolution(payload);
      
      // Se marcado extubação (fimVM), atualiza o campo data_extubacao na admissão
      if (fimVM === true) {
        await updateAdmission(selectedPatient.id, { data_extubacao: now });
      }

      setReportText(generateSBAR());
      setShowReport(true);
    } catch (err: any) {
      console.error("Erro Supabase:", err);
      setErrorMsg(`Erro no Banco de Dados: ${err.message || 'Verifique sua conexão.'}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleNewEvolution = () => {
    // Reset Navigation & UI
    setActiveSection('identificacao');
    setIsSubmitting(false);
    setErrorMsg(null);
    setObsTab('Dia');
    setShowReport(false);
    setReportText('');
    setCopied(false);
    setSearchQuery('');
    setSuggestions([]);
    setShowSuggestions(false);
    setSelectedPatient(null);
    setTurno('');

    // Reset Form Fields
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
    setCurrentFss('');
    setMrcScore('');
    setObs({ 'Dia': '', 'Noite': '' });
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
  };

  const toggleItem = (list: string[], setList: React.Dispatch<React.SetStateAction<string[]>>, item: string) => {
    setList(list.includes(item) ? list.filter(i => i !== item) : [...list, item]);
  };

  if (showReport) {
    return (
      <div className="flex flex-col h-full animate-fadeIn pb-10">
        <div className="max-w-3xl mx-auto w-full space-y-8">
          <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-10 border border-slate-200 dark:border-slate-700 shadow-2xl relative overflow-hidden">
            <div className="flex items-center justify-between mb-8">
              <div><h2 className="text-2xl font-display font-bold text-slate-800 dark:text-white">Relatório Gerado</h2><p className="text-xs text-slate-500 dark:text-slate-400 font-bold mt-2 uppercase tracking-widest font-sans">SBAR Pronto para Cópia</p></div>
              <div className="w-14 h-14 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-2xl flex items-center justify-center text-2xl"><i className="fas fa-clipboard-check"></i></div>
            </div>
            <div className="relative group">
              <pre className="w-full p-8 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-3xl text-[13px] font-mono leading-relaxed text-slate-800 dark:text-slate-200 overflow-x-auto whitespace-pre-wrap max-h-[600px]">{reportText}</pre>
              <button onClick={() => { navigator.clipboard.writeText(reportText); setCopied(true); setTimeout(() => setCopied(false), 2000); }} className={`absolute top-4 right-4 px-6 py-3 rounded-xl font-bold text-xs uppercase transition-all shadow-lg ${copied ? 'bg-emerald-500 text-white' : 'bg-indigo-600 text-white hover:bg-indigo-700'}`}>{copied ? <><i className="fas fa-check mr-2"></i> Copiado!</> : <><i className="fas fa-copy mr-2"></i> Copiar SBAR</>}</button>
            </div>
            
            <div className="flex flex-col sm:flex-row gap-4 mt-8">
              <button onClick={handleNewEvolution} className="flex-1 py-4 bg-indigo-600 text-white rounded-2xl font-bold text-xs uppercase hover:bg-indigo-700 transition-all shadow-lg order-1 sm:order-3 font-sans">
                 <i className="fas fa-plus-circle mr-2"></i> Nova Evolução
              </button>
              <button onClick={() => setShowReport(false)} className="flex-1 py-4 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-white rounded-2xl font-bold text-xs uppercase hover:bg-slate-50 dark:hover:bg-slate-600 transition-all order-2 sm:order-2 font-sans">
                 <i className="fas fa-pen mr-2"></i> Editar
              </button>
              <button onClick={onBack} className="flex-1 py-4 bg-slate-900 dark:bg-black text-white rounded-2xl font-bold text-xs uppercase hover:bg-slate-800 transition-all order-3 sm:order-1 font-sans">
                 <i className="fas fa-home mr-2"></i> Menu Principal
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const finalMotorConducts = dynamicConducts.filter(c => c.type === 'motora').length > 0 
    ? dynamicConducts.filter(c => c.type === 'motora').map(c => c.name)
    : CONDUTAS_MOTORAS;

  const finalRespConducts = dynamicConducts.filter(c => c.type === 'respiratoria').length > 0 
    ? dynamicConducts.filter(c => c.type === 'respiratoria').map(c => c.name)
    : CONDUTAS_RESPIRATORIAS;

  const finalMotorGoals = dynamicGoals.filter(g => g.type === 'motora').length > 0
    ? dynamicGoals.filter(g => g.type === 'motora').map(g => g.name)
    : METAS_MOTORAS;

  const finalRespGoals = dynamicGoals.filter(g => g.type === 'respiratoria').length > 0
    ? dynamicGoals.filter(g => g.type === 'respiratoria').map(g => g.name)
    : METAS_RESPIRATORIAS;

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
      <div className="flex flex-wrap gap-2 mb-8 bg-white/40 dark:bg-slate-900/40 p-2 rounded-2xl border border-white/20 sticky top-0 z-40 backdrop-blur-md">
        {navItems.map(item => (
          <button key={item.id} type="button" onClick={() => setActiveSection(item.id)} className={`flex-1 min-w-[100px] py-3 px-3 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 border-2 ${activeSection === item.id ? 'bg-indigo-600 border-indigo-600 text-white shadow-lg scale-[1.02]' : 'bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:border-indigo-200'}`}>
            <i className={item.icon}></i> <span className="hidden sm:inline">{item.label}</span>
          </button>
        ))}
      </div>

      <form onSubmit={handleFinish} className="space-y-10 max-w-5xl mx-auto w-full">
        {activeSection === 'identificacao' && (
          <div className="space-y-6 animate-slideUp">
            <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-10 border border-slate-200 dark:border-slate-700 shadow-sm">
              <h3 className="text-xl font-display font-bold text-indigo-600 dark:text-indigo-400 mb-8 flex items-center gap-3">Identificação e Equipe</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
                <div className="relative">
                  <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-widest mb-2 block">Buscar Paciente</label>
                  {!selectedPatient ? (
                    <div className="relative">
                      <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="w-full pl-12 pr-4 py-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-bold" placeholder="Nome do paciente..." />
                      {showSuggestions && suggestions.length > 0 && (
                        <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-2xl shadow-2xl z-50 overflow-hidden">
                          {suggestions.map(p => (
                            <button key={p.id} type="button" onClick={() => setSelectedPatient(p)} className="w-full px-5 py-4 text-left hover:bg-indigo-50 dark:hover:bg-indigo-900/40 border-b dark:border-slate-700 last:border-0 font-bold text-sm text-slate-800 dark:text-white">{p.patient_name} (Leito {p.leito})</button>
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
                              <p className="text-[9px] font-black text-indigo-400 uppercase tracking-tighter mb-0.5">Diagnóstico de Admissão</p>
                              <p className="text-xs font-bold text-slate-700 dark:text-slate-200 leading-relaxed italic line-clamp-3">{selectedPatient.diagnostico || 'Não informado.'}</p>
                           </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-widest mb-2 block">Turno da Evolução</label>
                  <div className="flex gap-2 bg-slate-100 dark:bg-slate-950 p-1.5 rounded-2xl">
                     {['Dia', 'Noite'].map(t => (
                        <button key={t} type="button" onClick={() => setTurno(t)} className={`flex-1 py-3 rounded-xl font-bold text-xs uppercase transition-all ${turno === t ? 'bg-white dark:bg-slate-700 shadow-sm text-indigo-600 dark:text-white' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700'}`}>{t}</button>
                     ))}
                  </div>
                </div>
              </div>
              {selectedPatient && (
                <div className="space-y-8 animate-fadeIn">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-8 border-t border-slate-100 dark:border-slate-700">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-widest ml-1">Médico Responsável</label>
                      <select value={medico} onChange={e => setMedico(e.target.value)} className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-2xl text-sm font-bold outline-none text-slate-800 dark:text-slate-100">
                        <option value="">{isStaffLoading ? "Carregando..." : doctorsList.length === 0 ? "Nenhum médico cadastrado (Vá em ADM)" : "Selecione um médico..."}</option>
                        {doctorsList.map(doc => <option key={doc.id} value={doc.name}>{doc.name}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-widest ml-1">Enfermeiro Responsável</label>
                      <select value={enfermeiro} onChange={e => setEnfermeiro(e.target.value)} className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-2xl text-sm font-bold outline-none text-slate-800 dark:text-slate-100">
                        <option value="">{isStaffLoading ? "Carregando..." : nursesList.length === 0 ? "Nenhum enfermeiro cadastrado (Vá em ADM)" : "Selecione um enfermeiro..."}</option>
                        {nursesList.map(nur => <option key={nur.id} value={nur.name}>{nur.name}</option>)}
                      </select>
                    </div>
                  </div>
                </div>
              )}
              <button type="button" onClick={() => setActiveSection('avaliacao')} className="mt-12 w-full py-4 bg-slate-900 dark:bg-black text-white rounded-2xl font-bold text-xs uppercase shadow-lg hover:bg-slate-800 transition-all disabled:opacity-30 tracking-widest" disabled={!selectedPatient || !turno}>Próxima Etapa</button>
            </div>
          </div>
        )}

        {activeSection === 'avaliacao' && (
          <div className="space-y-8 animate-slideUp">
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
                         <select value={rass} onChange={e => setRass(e.target.value)} className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-2xl font-bold outline-none text-slate-800 dark:text-slate-100">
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
                         <select value={glasgow} onChange={e => setGlasgow(e.target.value)} className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-2xl font-bold outline-none text-slate-800 dark:text-slate-100">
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
                <select value={nivelIndependencia} onChange={e => setNivelIndependencia(e.target.value)} className="w-full px-5 py-4 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-2xl font-bold text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-indigo-500">
                    <option value="DEPENDENTE">DEPENDENTE</option>
                    <option value="SEMI-DEPENDENTE">SEMI-DEPENDENTE</option>
                    <option value="INDEPENDENTE">INDEPENDENTE</option>
                </select>
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-10 border border-slate-200 dark:border-slate-700 shadow-sm">
              <h4 className="text-[11px] font-black text-rose-500 dark:text-rose-400 uppercase mb-8 flex items-center gap-2"><i className="fas fa-heartbeat"></i> Avaliação Cardiovascular</h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase block mb-2">Ritmo Cardíaco</label>
                  <select value={ritmoCardiaco} onChange={e => setRitmoCardiaco(e.target.value)} className="w-full p-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-xl font-bold text-slate-800 dark:text-slate-100">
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
                  <select value={hemodinamica} onChange={e => setHemodinamica(e.target.value)} className="w-full p-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-xl font-bold text-slate-800 dark:text-slate-100">
                    <option value="ESTÁVEL">ESTÁVEL</option>
                    <option value="INSTÁVEL">INSTÁVEL</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase block mb-2">Uso de DVA</label>
                  <select value={dvas} onChange={e => setDvas(e.target.value)} className="w-full p-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-xl font-bold text-slate-800 dark:text-slate-100">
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

            <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-10 border border-slate-200 dark:border-slate-700 shadow-sm">
              <h4 className="text-[11px] font-black text-cyan-600 dark:text-cyan-400 uppercase mb-8 flex items-center gap-2"><i className="fas fa-lungs"></i> Avaliação Respiratória</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
                <div>
                  <p className="text-sm font-bold text-slate-800 dark:text-white mb-4">Suporte Ventilatório</p>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => setIsVM(true)} className={`px-6 py-3 rounded-xl border-2 transition-all font-bold text-xs ${isVM === true ? 'bg-cyan-600 border-cyan-600 text-white shadow-md' : 'border-slate-100 dark:border-slate-700 text-slate-500 dark:text-slate-400'}`}>Em VM</button>
                    <button type="button" onClick={() => {setIsVM(false); setHasOutroDisp(true);}} className={`px-6 py-3 rounded-xl border-2 transition-all font-bold text-xs ${isVM === false && hasOutroDisp ? 'bg-indigo-600 border-indigo-600 text-white shadow-md' : 'border-slate-100 dark:border-slate-700 text-slate-500 dark:text-slate-400'}`}>Oxigenioterapia</button>
                    <button type="button" onClick={() => {setIsVM(false); setHasOutroDisp(false);}} className={`px-6 py-3 rounded-xl border-2 transition-all font-bold text-xs ${isVM === false && !hasOutroDisp ? 'bg-emerald-600 border-emerald-600 text-white shadow-md' : 'border-slate-100 dark:border-slate-700 text-slate-500 dark:text-slate-400'}`}>Ar Ambiente</button>
                  </div>
                </div>
                <div className="space-y-4">
                  {isVM && (
                    <div className="space-y-3 animate-fadeIn">
                       <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase">Modo & Parâmetros</label>
                       <div className="grid grid-cols-2 gap-4">
                        <select value={modoVM} onChange={e => setModoVM(e.target.value)} className="p-4 border border-slate-100 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-900 font-bold text-xs outline-none text-slate-800 dark:text-slate-100">
                            <option value="PCV">PCV</option>
                            <option value="VCV">VCV</option>
                            <option value="PSV">PSV</option>
                            <option value="SIMV">SIMV</option>
                            <option value="PRVC">PRVC</option>
                            <option value="HFOV">HFOV</option>
                        </select>
                        <input value={parametrosVM} onChange={e => setParametrosVM(e.target.value)} placeholder="Parâmetros..." className="p-4 border border-slate-100 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-900 text-xs outline-none text-slate-800 dark:text-slate-100 font-bold" />
                      </div>
                    </div>
                  )}
                  {hasOutroDisp && !isVM && (
                    <div className="space-y-3 animate-fadeIn">
                        <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase">Dispositivo</label>
                        <select value={qualDisp} onChange={e => setQualDisp(e.target.value)} className="w-full p-4 border border-slate-100 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-900 font-bold text-xs outline-none text-slate-800 dark:text-slate-100">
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
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                    <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase mb-2 block">SpO2 (%)</label>
                    <select value={spo2} onChange={e => setSpo2(e.target.value)} className="w-full p-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-xl font-bold text-xs text-slate-800 dark:text-white outline-none">
                        <option value="> 95%">Acima de 95%</option>
                        <option value="92-95%">92% a 95%</option>
                        <option value="90-92%">90% a 92%</option>
                        <option value="< 90%">Abaixo de 90%</option>
                    </select>
                </div>
                <div><label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase mb-2 block">Esforço</label><select value={esforcoResp} onChange={e => setEsforcoResp(e.target.value)} className="w-full p-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-xl font-bold text-xs text-slate-800 dark:text-white outline-none"><option value="AUSENTE">AUSENTE</option><option value="LEVE">LEVE</option><option value="MODERADO">MODERADO</option><option value="GRAVE">GRAVE</option></select></div>
                <div><label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase mb-2 block">Padrão</label><select value={padraoResp} onChange={e => setPadraoResp(e.target.value)} className="w-full p-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-xl font-bold text-xs text-slate-800 dark:text-white outline-none"><option value="EUPNEIA">EUPNEIA</option><option value="TAQUIPNEIA">TAQUIPNEIA</option><option value="BRADIPNEIA">BRADIPNEIA</option><option value="DISPNEIA">DISPNEIA</option></select></div>
              </div>
              <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-6">
                <div><label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase mb-2 block">Ausculta</label><textarea value={auscultaPulmonar} onChange={e => setAuscultaPulmonar(e.target.value)} className="w-full p-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-white font-bold" rows={2} placeholder="MV+ s/ RA..." /></div>
                <div><label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase mb-2 block">Marcadores</label><select value={marcadoresResp} onChange={e => setMarcadoresResp(e.target.value)} className="w-full p-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-xl font-bold text-xs text-slate-800 dark:text-white outline-none"><option value="ESTÁVEIS">ESTÁVEIS</option><option value="INSTÁVEL">INSTÁVEL</option><option value="PIORA CLÍNICA">PIORA CLÍNICA</option><option value="MELHORA">MELHORA</option></select></div>
              </div>
            </div>
            
            <button type="button" onClick={() => setActiveSection('imagens')} className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold text-xs uppercase shadow-lg hover:bg-indigo-700 transition-all tracking-widest">Próxima Etapa</button>
          </div>
        )}
        
        {activeSection === 'imagens' && (
           <div className="space-y-8 animate-slideUp">
             <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-10 border border-slate-200 dark:border-slate-700 shadow-sm">
                <h4 className="text-[11px] font-black text-slate-600 dark:text-slate-400 uppercase mb-8 flex items-center gap-2"><i className="fas fa-x-ray"></i> Exames de Imagem</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div><label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase block mb-2">Raio X de Tórax</label><textarea value={raioX} onChange={e => setRaioX(e.target.value)} className="w-full p-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-white font-bold outline-none focus:ring-2 focus:ring-indigo-500" rows={5} placeholder="Descreva os achados..." /></div>
                    <div><label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase block mb-2">Outros Exames (TC/USG)</label><textarea value={examesImagem} onChange={e => setExamesImagem(e.target.value)} className="w-full p-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-white font-bold outline-none focus:ring-2 focus:ring-indigo-500" rows={5} placeholder="Descreva outros exames relevantes..." /></div>
                </div>
                <button type="button" onClick={() => setActiveSection('funcionalidade')} className="mt-8 w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold text-xs uppercase shadow-lg hover:bg-indigo-700 transition-all tracking-widest">Próxima Etapa</button>
             </div>
           </div>
        )}

        {activeSection === 'funcionalidade' && (
           <div className="space-y-8 animate-slideUp">
             <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-10 border border-slate-200 dark:border-slate-700 shadow-sm">
                <h4 className="text-[11px] font-black text-amber-600 dark:text-amber-500 uppercase mb-8 flex items-center gap-2"><i className="fas fa-running"></i> Funcionalidade</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div>
                        <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase block mb-2">FSS Atual (6-30)</label>
                        <select value={currentFss} onChange={e => setCurrentFss(e.target.value)} className="w-full p-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-xl font-bold text-xs text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-amber-500">
                           <option value="">Selecione o score total...</option>
                           {Array.from({length: 25}, (_, i) => i + 6).map(v => (
                             <option key={v} value={v.toString()}>{v} pontos {v === 6 ? '(Normal)' : v >= 25 ? '(Disfunção Grave)' : ''}</option>
                           ))}
                        </select>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 italic mt-2">Pediatric Functional Status Scale</p>
                    </div>
                    <div>
                        <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase block mb-2">Força Muscular (MRC 0-60)</label>
                        <select value={mrcScore} onChange={e => setMrcScore(e.target.value)} className="w-full p-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-xl font-bold text-xs text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-amber-500">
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
           <div className="space-y-8 animate-slideUp">
             <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-10 border border-slate-200 dark:border-slate-700 shadow-sm">
                <h3 className="text-xl font-display font-bold text-rose-600 dark:text-rose-500 mb-10">Ocorrências e Desfechos</h3>
                
                <div className="space-y-6">
                    {/* Grupo VM */}
                    {isVM && (
                      <>
                        <div className="p-6 bg-slate-50 dark:bg-slate-900/50 rounded-3xl border border-slate-100 dark:border-slate-700 animate-fadeIn">
                            <p className="font-bold text-xs uppercase mb-4 text-slate-700 dark:text-slate-200">TRE Realizado?</p>
                            <div className="flex gap-4 mb-4">
                                <button type="button" onClick={() => { setTreElegivel(true); setDataTre(new Date().toISOString().split('T')[0]); setMotivoNaoTre(''); }} className={`flex-1 py-3 rounded-xl font-bold text-xs border transition-all ${treElegivel === true ? 'bg-emerald-100 dark:bg-emerald-900/40 border-emerald-500 text-emerald-700 dark:text-emerald-400 shadow-sm' : 'bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'}`}>SIM</button>
                                <button type="button" onClick={() => { setTreElegivel(false); setDataTre(''); }} className={`flex-1 py-3 rounded-xl font-bold text-xs border transition-all ${treElegivel === false ? 'bg-rose-100 dark:bg-rose-900/40 border-rose-500 text-rose-700 dark:text-rose-400 shadow-sm' : 'bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'}`}>NÃO</button>
                            </div>
                            {treElegivel === false && (
                                <select value={motivoNaoTre} onChange={e => setMotivoNaoTre(e.target.value)} className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-800 dark:text-slate-100 outline-none">
                                    <option value="">Selecione o motivo da não realização...</option>
                                    <option value="Instabilidade Hemodinâmica">Instabilidade Hemodinâmica</option>
                                    <option value="Sedação Profunda (RASS &lt; -3)">Sedação Profunda (RASS &lt; -3)</option>
                                    <option value="Ausência de Drive Respiratório">Ausência de Drive Respiratório</option>
                                    <option value="Parâmetros Ventilatórios Elevados">Parâmetros Ventilatórios Elevados</option>
                                    <option value="Uso de Bloqueador Neuromuscular">Uso de Bloqueador Neuromuscular</option>
                                    <option value="Piora Clínica nas últimas 24h">Piora Clínica nas últimas 24h</option>
                                    <option value="Piora Radiológica Recente">Piora Radiológica Recente</option>
                                </select>
                            )}
                            {treElegivel === true && (
                                <input type="date" value={dataTre} onChange={e => setDataTre(e.target.value)} className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-xs font-bold" />
                            )}
                        </div>

                        <div className="p-6 bg-slate-50 dark:bg-slate-900/50 rounded-3xl border border-slate-100 dark:border-slate-700 animate-fadeIn">
                            <p className="font-bold text-xs uppercase mb-4 text-slate-700 dark:text-slate-200">Houve Extubação/Fim de VM?</p>
                            <div className="flex gap-4 mb-4">
                                <button type="button" onClick={() => setFimVM(true)} className={`flex-1 py-3 rounded-xl font-bold text-xs border transition-all ${fimVM === true ? 'bg-emerald-100 dark:bg-emerald-900/40 border-emerald-500 text-emerald-700 dark:text-emerald-400 shadow-sm' : 'bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'}`}>SIM</button>
                                <button type="button" onClick={() => setFimVM(false)} className={`flex-1 py-3 rounded-xl font-bold text-xs border transition-all ${fimVM === false ? 'bg-slate-100 dark:bg-slate-700 border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300 shadow-sm' : 'bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'}`}>NÃO</button>
                            </div>
                            {fimVM === true && (
                                <select value={motivoFimVM} onChange={e => setMotivoFimVM(e.target.value)} className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-800 dark:text-slate-100 outline-none">
                                    <option value="">Selecione o motivo...</option>
                                    <option value="Sucesso no Desmame">Sucesso no Desmame</option>
                                    <option value="Extubação Paliativa">Extubação Paliativa</option>
                                    <option value="Óbito">Óbito</option>
                                    <option value="Traqueostomia">Traqueostomia</option>
                                </select>
                            )}
                        </div>

                        <div className="p-6 bg-slate-50 dark:bg-slate-900/50 rounded-3xl border border-slate-100 dark:border-slate-700 animate-fadeIn">
                            <p className="font-bold text-xs uppercase mb-4 text-slate-700 dark:text-slate-200">Extubação Acidental?</p>
                            <div className="flex gap-4">
                                <button type="button" onClick={() => setHouveAspiracao(true)} className={`flex-1 py-3 rounded-xl font-bold text-xs border transition-all ${houveAspiracao === true ? 'bg-rose-100 dark:bg-rose-900/40 border-rose-500 text-rose-700 dark:text-rose-400 shadow-sm' : 'bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'}`}>SIM</button>
                                <button type="button" onClick={() => setHouveAspiracao(false)} className={`flex-1 py-3 rounded-xl font-bold text-xs border transition-all ${houveAspiracao === false ? 'bg-emerald-100 dark:bg-emerald-900/40 border-emerald-500 text-emerald-700 dark:text-emerald-400 shadow-sm' : 'bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'}`}>NÃO</button>
                            </div>
                        </div>
                      </>
                    )}

                    {!isVM && (
                      <div className="p-6 bg-slate-50 dark:bg-slate-900/50 rounded-3xl border border-slate-100 dark:border-slate-700 animate-fadeIn">
                          <p className="font-bold text-xs uppercase mb-4 text-slate-700 dark:text-slate-200">Falha de Extubação?</p>
                          <div className="flex gap-4 mb-4">
                              <button type="button" onClick={() => setFalhaExtubacao(true)} className={`flex-1 py-3 rounded-xl font-bold text-xs border transition-all ${falhaExtubacao === true ? 'bg-rose-100 dark:bg-rose-900/40 border-rose-500 text-rose-700 dark:text-rose-400 shadow-sm' : 'bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'}`}>SIM</button>
                              <button type="button" onClick={() => setFalhaExtubacao(false)} className={`flex-1 py-3 rounded-xl font-bold text-xs border transition-all ${falhaExtubacao === false ? 'bg-emerald-100 dark:bg-emerald-900/40 border-emerald-500 text-emerald-700 dark:text-emerald-400 shadow-sm' : 'bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'}`}>NÃO</button>
                          </div>
                          {falhaExtubacao === true && (
                              <select value={motivoFalhaExt} onChange={e => setMotivoFalhaExt(e.target.value)} className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-800 dark:text-slate-100 outline-none">
                                  <option value="">Selecione o motivo da falha...</option>
                                  <option value="Obstrução VAS (Estridor/Edema)">Obstrução VAS (Estridor/Edema)</option>
                                  <option value="Excesso de Secreção">Excesso de Secreção</option>
                                  <option value="Fadiga Muscular">Fadiga Muscular</option>
                                  <option value="Troca Gasosa Inadequada">Troca Gasosa Inadequada</option>
                                  <option value="Instabilidade Hemodinâmica">Instabilidade Hemodinâmica</option>
                                  <option value="Rebaixamento de Nível de Consciência">Rebaixamento de Nível de Consciência</option>
                                  <option value="Outros">Outros</option>
                              </select>
                          )}
                      </div>
                    )}

                    {motivoFimVM !== 'Óbito' && (
                      <div className="p-6 bg-slate-100 dark:bg-slate-950 rounded-3xl mt-6 animate-fadeIn">
                          <p className="font-bold text-sm uppercase tracking-widest text-slate-700 dark:text-slate-200 mb-4">Desfecho Geral do Plantão</p>
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                              {(['Nenhum', 'Alta', 'Evasão', 'Óbito'] as const).map(d => (
                              <button key={d} type="button" onClick={() => {setDesfechoPlantao(d); setDataDesfecho(new Date().toLocaleString('pt-BR'));}} className={`py-4 rounded-2xl font-black text-[10px] uppercase border-2 transition-all ${desfechoPlantao === d ? 'bg-indigo-600 border-indigo-600 text-white shadow-lg' : 'bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'}`}>{d === 'Nenhum' ? 'CONTINUANTE' : d}</button>
                              ))}
                          </div>
                      </div>
                    )}
                </div>
                <button type="button" onClick={() => setActiveSection('periodo')} className="mt-12 w-full py-4 bg-rose-600 text-white rounded-2xl font-bold text-xs uppercase shadow-lg hover:bg-rose-700 transition-all tracking-widest">Próxima Etapa</button>
             </div>
           </div>
        )}

        {activeSection === 'periodo' && (
          <div className="space-y-8 animate-slideUp">
            <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-10 border border-slate-200 dark:border-slate-700 shadow-sm">
              <div className="flex items-center justify-between mb-8">
                <h4 className="text-[10px] font-black text-slate-600 dark:text-slate-400 uppercase tracking-widest">Relatório por Turno</h4>
                <div className="flex gap-1 bg-slate-100 dark:bg-slate-950 p-1 rounded-xl">
                  {(['Dia', 'Noite'] as const).map(t => (
                    <button key={t} type="button" onClick={() => setObsTab(t)} className={`px-8 py-2 rounded-lg text-[10px] font-black uppercase transition-all ${obsTab === t ? 'bg-white dark:bg-slate-800 shadow-sm text-indigo-600 dark:text-white' : 'text-slate-500 dark:text-slate-400'}`}>{t}</button>
                  ))}
                </div>
              </div>
              <textarea value={obs[obsTab]} onChange={e => setObs({...obs, [obsTab]: e.target.value})} rows={12} className="w-full p-8 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-[2rem] text-sm outline-none resize-none text-slate-800 dark:text-slate-100 font-bold placeholder:text-slate-400 dark:placeholder:text-slate-500" placeholder={`Ocorrências detalhadas do plantão ${obsTab.toLowerCase()}...`} />
              <button type="button" onClick={() => setActiveSection('recomendacoes')} className="mt-8 w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold text-xs uppercase shadow-lg hover:bg-indigo-700 transition-all tracking-widest">Próxima Etapa</button>
            </div>
          </div>
        )}

        {activeSection === 'recomendacoes' && (
          <div className="space-y-10 animate-slideUp">
            <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-10 border border-slate-200 dark:border-slate-700 shadow-sm">
              <h3 className="text-xl font-display font-bold text-emerald-600 dark:text-emerald-500 mb-10">Condutas Aplicadas</h3>
              
              {/* BLOCO DE METAS */}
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
                      <label key={m} className={`flex items-center gap-3 p-4 rounded-xl border transition-all cursor-pointer ${metasResp.includes(m) ? 'bg-emerald-50/50 dark:bg-emerald-900/40 border-emerald-400 dark:border-emerald-600' : 'bg-slate-50 dark:bg-slate-900 border-transparent'}`}>
                        <input type="checkbox" checked={metasResp.includes(m)} onChange={() => toggleItem(metasResp, setMetasResp, m)} className="w-5 h-5 rounded border-slate-300 dark:border-slate-600 text-emerald-600" />
                        <span className="text-sm font-bold text-slate-800 dark:text-slate-200">{m}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>

              {/* BLOCO DE CONDUTAS */}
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
                <button type="submit" disabled={isSubmitting || !selectedPatient || !turno} className="px-16 py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-bold text-xs uppercase tracking-[0.2em] shadow-xl flex items-center gap-4 active:scale-95 disabled:opacity-30 transition-all">
                  {isSubmitting ? <i className="fas fa-circle-notch fa-spin"></i> : <i className="fas fa-cloud-upload-alt"></i>} Finalizar e Gerar SBAR
                </button>
              </div>
            </div>
          </div>
        )}
      </form>
    </div>
  );
};

export default EvolutionView;
