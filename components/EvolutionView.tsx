
import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { fetchAdmissions, saveEvolution } from '../services/api';
import { METAS_MOTORAS, METAS_RESPIRATORIAS, CONDUTAS_MOTORAS, CONDUTAS_RESPIRATORIAS } from '../constants';

interface Props {
  posto: 'A' | 'B';
  onBack: () => void;
  userRole?: 'admin' | 'user' | 'guest';
}

const EvolutionView: React.FC<Props> = ({ posto, onBack, userRole }) => {
  const [activeSection, setActiveSection] = useState<string>('identificacao');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [obsTab, setObsTab] = useState<'Manhã' | 'Tarde' | 'Noite'>('Manhã');
  
  // Estado para o Relatório SBAR
  const [showReport, setShowReport] = useState(false);
  const [reportText, setReportText] = useState('');
  const [copied, setCopied] = useState(false);

  // --- Estados do Formulário ---
  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState<any | null>(null);
  const [turno, setTurno] = useState('');

  const [medico, setMedico] = useState('');
  const [enfermeiro, setEnfermeiro] = useState('');

  const [metasMotoras, setMetasMotoras] = useState<string[]>([]);
  const [metasResp, setMetasResp] = useState<string[]>([]);

  const [isSedado, setIsSedado] = useState<boolean | null>(null);
  const [rass, setRass] = useState('');
  const [glasgow, setGlasgow] = useState('');
  const [ritmoCardiaco, setRitmoCardiaco] = useState('');
  const [hemodinamica, setHemodinamica] = useState('');
  const [dvas, setDvas] = useState('');
  const [isVM, setIsVM] = useState<boolean | null>(null);
  const [modoVM, setModoVM] = useState('');
  const [parametrosVM, setParametrosVM] = useState('');
  const [hasOutroDisp, setHasOutroDisp] = useState<boolean | null>(null);
  const [qualDisp, setQualDisp] = useState('');
  const [obs, setObs] = useState({ 'Manhã': '', 'Tarde': '', 'Noite': '' });

  // Ocorrências - CAMPOS RESTAURADOS
  const [treElegivel, setTreElegivel] = useState<boolean | null>(null);
  const [dataTre, setDataTre] = useState('');
  const [motivoNaoTre, setMotivoNaoTre] = useState('');
  
  const [fimVM, setFimVM] = useState<boolean | null>(null);
  const [motivoFimVM, setMotivoFimVM] = useState('');
  
  const [falhaExtubacao, setFalhaExtubacao] = useState<boolean | null>(null);
  const [dataFalhaExt, setDataFalhaExt] = useState('');
  const [motivoFalhaExt, setMotivoFalhaExt] = useState('');
  
  const [houveAspiracao, setHouveAspiracao] = useState<boolean | null>(null);
  const [dataAspiracao, setDataAspiracao] = useState('');

  const [desfechoPlantao, setDesfechoPlantao] = useState<'Nenhum' | 'Alta' | 'Evasão' | 'Óbito'>('Nenhum');
  const [dataDesfecho, setDataDesfecho] = useState('');

  const [recomendaMotoras, setRecomendaMotoras] = useState<string[]>([]);
  const [recomendaResp, setRecomendaResp] = useState<string[]>([]);

  const isArAmbiente = isVM === false && hasOutroDisp === false;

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

  const generateSBAR = () => {
    const divider = "========================================\n";
    let sbar = `EVOLUÇÃO DE FISIOTERAPIA - SBAR\n\n${divider}SITUAÇÃO\n${divider}`;
    
    sbar += `LEITO: ${selectedPatient?.leito || 'N/I'}\n`;
    sbar += `PACIENTE: ${selectedPatient?.patient_name?.toUpperCase() || 'N/I'}\n`;
    sbar += `IMS ATUAL: ${selectedPatient?.ims_score || '0.0'}\n`;
    sbar += `DIAGNÓSTICO PRINCIPAL:\n${selectedPatient?.diagnostico || 'Não informado'}\n\n`;
    sbar += `COMORBIDADES:\n${selectedPatient?.comorbidades || 'Nenhuma informada'}\n\n`;

    sbar += `${divider}BREVE HISTÓRICO\n${divider}`;
    sbar += `HISTÓRICO MOTOR:\n${metasMotoras.length > 0 ? metasMotoras.join(', ') : 'Em acompanhamento'}\n\n`;
    sbar += `HISTÓRICO RESPIRATÓRIO:\n`;
    sbar += isVM ? `EM VM DESDE: ${selectedPatient?.data_intubacao || 'N/I'} | MODO: ${modoVM || 'N/I'}\n` : `RESPIRAÇÃO ESPONTÂNEA | SUPORTE: ${qualDisp || 'Ar Ambiente'}\n`;
    
    // Ocorrências Clínicas no Relatório
    if (!isArAmbiente) {
      sbar += `TRE ELEGÍVEL: ${treElegivel === true ? 'Sim (' + dataTre + ')' : treElegivel === false ? 'Não (' + motivoNaoTre + ')' : 'N/A'}\n`;
      sbar += `FIM DE VM: ${fimVM === true ? 'Sim (' + motivoFimVM + ')' : 'Não'}\n`;
      if (falhaExtubacao) sbar += `FALHA DE EXTUBAÇÃO: Sim - Motivo: ${motivoFalhaExt} em ${dataFalhaExt}\n`;
    }
    sbar += `ASPIRAÇÃO TRAQUEAL: ${houveAspiracao ? 'Realizada em ' + dataAspiracao : 'Não realizada no turno'}\n\n`;

    sbar += `${divider}AVALIAÇÃO ATUAL\n${divider}`;
    sbar += `AVALIAÇÃO NEUROLÓGICA:\n`;
    sbar += isSedado ? `RASS: ${rass || 'N/I'}\n` : `Glasgow: ${glasgow || 'N/I'}\n`;
    
    sbar += `AVALIAÇÃO CARDIORRESPIRATÓRIA:\n`;
    sbar += `Drogas Vasoativas: ${dvas || 'Sem uso de DVA'}\n`;
    sbar += `Hemodinâmica: ${hemodinamica || 'Estável'}\n`;
    sbar += `Ritmo Cardíaco: ${ritmoCardiaco || 'Sinusal'}\n\n`;

    sbar += `AVALIAÇÃO RESPIRATÓRIA:\n`;
    sbar += `Suporte: ${isVM ? 'VM (' + (modoVM || 'N/I') + ') Parâmetros: ' + (parametrosVM || 'N/I') : (hasOutroDisp ? qualDisp : 'Ar Ambiente')}\n\n`;

    sbar += `EVOLUÇÕES POR PERÍODO:\n`;
    sbar += `Manhã: ${obs['Manhã'] || 'Não informado'}\n`;
    sbar += `Tarde: ${obs['Tarde'] || 'Não informado'}\n`;
    sbar += `Noite: ${obs['Noite'] || 'Não informado'}\n\n`;

    sbar += `${divider}RECOMENDAÇÃO/CONDUTA\n${divider}`;
    sbar += `CONDUTA MOTORA:\n${recomendaMotoras.length > 0 ? recomendaMotoras.join(', ') : 'Manutenção'}\n\n`;
    sbar += `CONDUTA RESPIRATÓRIA:\n${recomendaResp.length > 0 ? recomendaResp.join(', ') : 'Vigilância'}\n\n`;
    sbar += `METAS/PLANO TERAPÊUTICO:\n${[...metasMotoras, ...metasResp].join(' / ') || 'Manutenção do quadro'}\n`;
    
    if (desfechoPlantao !== 'Nenhum' || motivoFimVM === 'Óbito') {
      sbar += `\nDESFECHO: ${motivoFimVM === 'Óbito' ? 'ÓBITO' : desfechoPlantao.toUpperCase()} EM ${dataDesfecho || new Date().toLocaleString('pt-BR')}\n`;
    }

    return sbar;
  };

  const handleFinish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatient) return;

    setIsSubmitting(true);
    setErrorMsg(null);

    const payload = {
      admission_id: selectedPatient.id,
      posto,
      turno,
      medico,
      enfermeiro,
      metas_motoras: metasMotoras,
      metas_resp: metasResp,
      is_sedado: isSedado,
      rass: isSedado ? rass : null,
      glasgow: !isSedado ? glasgow : null,
      ritmo_cardiaco: ritmoCardiaco,
      hemodinamica,
      dvas,
      is_vm: isVM,
      modo_vm: isVM ? modoVM : null,
      parametros_vm: isVM ? parametrosVM : null,
      outro_disp: hasOutroDisp ? qualDisp : (isVM ? null : 'Ar Ambiente'),
      obs_manha: obs['Manhã'],
      obs_tarde: obs['Tarde'],
      obs_noite: obs['Noite'],
      tre_elegivel: isArAmbiente ? null : treElegivel,
      data_tre: treElegivel ? dataTre : null,
      motivo_nao_tre: !treElegivel ? motivoNaoTre : null,
      fim_vm: isArAmbiente ? null : fimVM,
      motivo_fim_vm: fimVM ? motivoFimVM : null,
      falha_extubacao: isArAmbiente ? null : falhaExtubacao,
      data_falha_ext: falhaExtubacao ? dataFalhaExt : null,
      motivo_falha_ext: falhaExtubacao ? motivoFalhaExt : null,
      houve_aspiracao: isArAmbiente ? null : houveAspiracao,
      data_aspiracao: houveAspiracao ? dataAspiracao : null,
      desfecho_plantao: motivoFimVM === 'Óbito' ? 'Óbito' : desfechoPlantao,
      data_desfecho: (motivoFimVM === 'Óbito' || desfechoPlantao !== 'Nenhum') ? (dataDesfecho || new Date().toLocaleString('pt-BR')) : null,
      condutas_motoras: recomendaMotoras,
      condutas_resp: recomendaResp,
      created_at: new Date().toISOString()
    };

    try {
      await saveEvolution(payload);
      const generatedReport = generateSBAR();
      setReportText(generatedReport);
      setSuccess(true);
      setShowReport(true);
      setIsSubmitting(false);
    } catch (err: any) {
      setErrorMsg("Erro ao salvar no banco de dados. Verifique a conexão.");
      setIsSubmitting(false);
    }
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(reportText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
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
              <div>
                <h2 className="text-2xl font-display font-bold text-slate-800 dark:text-white">Evolução Concluída</h2>
                <p className="text-sm text-slate-500 font-medium">Relatório SBAR gerado com sucesso para cópia.</p>
              </div>
              <div className="w-14 h-14 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center text-2xl animate-bounce">
                <i className="fas fa-check-double"></i>
              </div>
            </div>

            <div className="relative group">
              <pre className="w-full p-8 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-3xl text-[13px] font-mono leading-relaxed text-slate-700 dark:text-slate-300 overflow-x-auto whitespace-pre-wrap max-h-[500px]">
                {reportText}
              </pre>
              
              <button 
                onClick={copyToClipboard}
                className={`absolute top-4 right-4 px-6 py-3 rounded-xl font-bold text-xs uppercase tracking-widest transition-all flex items-center gap-2 shadow-lg ${copied ? 'bg-emerald-500 text-white' : 'bg-indigo-600 text-white hover:bg-indigo-700'}`}
              >
                {copied ? <><i className="fas fa-check"></i> Copiado!</> : <><i className="fas fa-copy"></i> Copiar Relatório</>}
              </button>
            </div>

            <div className="mt-10 flex flex-col sm:flex-row gap-4 items-center justify-between">
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest flex items-center gap-2">
                <i className="fas fa-info-circle"></i> Os dados foram salvos no banco de dados administrativo.
              </p>
              <button onClick={onBack} className="px-10 py-4 bg-slate-900 text-white rounded-2xl font-bold text-xs uppercase tracking-widest hover:bg-slate-800 transition-all">
                Voltar ao Início
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const sections = [
    { id: 'identificacao', label: 'Identificação', icon: 'fas fa-id-card' },
    { id: 'equipe', label: 'Equipe & Metas', icon: 'fas fa-users' },
    { id: 'avaliacao', label: 'Avaliação Clínica', icon: 'fas fa-stethoscope' },
    { id: 'ocorrencias', label: 'Ocorrências', icon: 'fas fa-exclamation-circle' },
    { id: 'recomendacoes', label: 'Condutas', icon: 'fas fa-clipboard-check' },
  ];

  return (
    <div className="flex flex-col h-full animate-fadeIn pb-24 relative">
      
      {/* Navegação entre Seções */}
      <div className="flex flex-wrap gap-2 mb-8 bg-white/40 dark:bg-slate-900/40 p-2 rounded-2xl backdrop-blur-md border border-white/20 sticky top-0 z-40">
        {sections.map(s => (
          <button 
            key={s.id}
            type="button"
            onClick={() => setActiveSection(s.id)}
            className={`flex-1 min-w-[120px] py-3 px-4 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 border-2 ${activeSection === s.id ? 'bg-indigo-600 border-indigo-600 text-white shadow-lg' : 'bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-700 text-slate-400 hover:border-indigo-300'}`}
          >
            <i className={s.icon}></i>
            <span className="hidden sm:inline">{s.label}</span>
          </button>
        ))}
      </div>

      <form onSubmit={handleFinish} className="space-y-10 max-w-5xl mx-auto w-full">
        
        {/* SEÇÃO 1: IDENTIFICAÇÃO - RESTAURAÇÃO DO DIAGNÓSTICO */}
        {activeSection === 'identificacao' && (
          <div className="space-y-6 animate-slideUp">
            <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-10 border border-slate-200 dark:border-slate-700 shadow-sm relative overflow-hidden">
              <h3 className="text-xl font-display font-bold text-indigo-600 mb-8 flex items-center gap-3">Identificação do Paciente</h3>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="relative">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block">Paciente</label>
                  {!selectedPatient ? (
                    <div className="relative">
                      <i className="fas fa-search absolute left-4 top-1/2 -translate-y-1/2 text-slate-300"></i>
                      <input 
                        type="text" 
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-12 pr-4 py-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
                        placeholder="Pesquisar por nome..."
                      />
                      {showSuggestions && suggestions.length > 0 && (
                        <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-2xl shadow-2xl z-50 max-h-48 overflow-y-auto">
                          {suggestions.map(p => (
                            <button key={p.id} type="button" onClick={() => setSelectedPatient(p)} className="w-full px-5 py-4 text-left hover:bg-indigo-50 dark:hover:bg-indigo-900/20 border-b border-slate-50 dark:border-slate-700 last:border-0 flex items-center justify-between">
                              <span className="font-bold text-sm dark:text-white">{p.patient_name}</span>
                              <span className="text-[10px] font-bold text-indigo-500 uppercase">Leito {p.leito}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="p-4 bg-indigo-50 dark:bg-indigo-900/30 rounded-2xl border border-indigo-100 dark:border-indigo-800 flex items-center justify-between animate-fadeIn">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-indigo-600 text-white flex items-center justify-center text-lg shadow-md"><i className="fas fa-child"></i></div>
                        <div>
                          <p className="font-bold text-slate-800 dark:text-white">{selectedPatient.patient_name}</p>
                          <p className="text-[10px] font-bold text-indigo-600 uppercase tracking-tighter">Posto {selectedPatient.posto} • Leito {selectedPatient.leito}</p>
                        </div>
                      </div>
                      <button type="button" onClick={() => setSelectedPatient(null)} className="text-rose-500 hover:bg-rose-50 p-2 rounded-xl transition-all"><i className="fas fa-times-circle text-xl"></i></button>
                    </div>
                  )}
                </div>

                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block">Turno</label>
                  <div className="flex bg-slate-100 dark:bg-slate-900 p-1.5 rounded-2xl">
                    {['Manhã', 'Tarde', 'Noite'].map(t => (
                      <button key={t} type="button" onClick={() => setTurno(t)} className={`flex-1 py-3 rounded-xl text-[10px] font-black uppercase transition-all ${turno === t ? 'bg-white dark:bg-slate-800 text-indigo-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}>{t}</button>
                    ))}
                  </div>
                </div>
              </div>

              {selectedPatient && (
                <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6 animate-fadeIn">
                  <div className="p-5 bg-slate-50 dark:bg-slate-900/50 rounded-3xl border border-slate-100 dark:border-slate-800">
                    <p className="text-[9px] font-bold text-indigo-500 uppercase tracking-widest mb-2">Diagnóstico de Admissão</p>
                    <p className="text-sm font-medium text-slate-700 dark:text-slate-200 leading-relaxed">{selectedPatient.diagnostico || 'Não informado na admissão'}</p>
                  </div>
                  <div className="p-5 bg-slate-50 dark:bg-slate-900/50 rounded-3xl border border-slate-100 dark:border-slate-800">
                    <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-2">Comorbidades / Histórico</p>
                    <p className="text-sm italic text-slate-500 dark:text-slate-400 leading-relaxed">{selectedPatient.comorbidades || 'Sem comorbidades relatadas'}</p>
                  </div>
                </div>
              )}
              
              <button type="button" onClick={() => setActiveSection('equipe')} disabled={!selectedPatient || !turno} className="mt-10 w-full py-4 bg-slate-900 text-white rounded-2xl font-bold text-xs uppercase tracking-widest shadow-lg hover:bg-slate-800 transition-all disabled:opacity-30">Próxima Etapa</button>
            </div>
          </div>
        )}

        {/* SEÇÃO 2: EQUIPE & METAS */}
        {activeSection === 'equipe' && (
          <div className="space-y-8 animate-slideUp">
            <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-10 border border-slate-200 dark:border-slate-700 shadow-sm">
              <h3 className="text-xl font-display font-bold text-emerald-600 mb-8 flex items-center gap-3">Planejamento do Dia</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-10">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Médico do Posto</label>
                  <input type="text" value={medico} onChange={e => setMedico(e.target.value)} className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-2xl outline-none focus:ring-2 focus:ring-emerald-500" placeholder="Responsável médico" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Enfermeiro Responsável</label>
                  <input type="text" value={enfermeiro} onChange={e => setEnfermeiro(e.target.value)} className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-2xl outline-none focus:ring-2 focus:ring-emerald-500" placeholder="Nome do enfermeiro" />
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 pt-8 border-t border-slate-50 dark:border-slate-900">
                <div>
                  <h4 className="text-[11px] font-black text-indigo-500 uppercase tracking-widest mb-6 flex items-center gap-2"><i className="fas fa-running"></i> Metas Motoras</h4>
                  <div className="grid grid-cols-1 gap-2">
                    {METAS_MOTORAS.map(m => (
                      <label key={m} className={`flex items-center gap-3 p-4 rounded-2xl border-2 transition-all cursor-pointer ${metasMotoras.includes(m) ? 'bg-indigo-50 border-indigo-500 dark:bg-indigo-900/20' : 'bg-slate-50 dark:bg-slate-900 border-transparent'}`}>
                        <input type="checkbox" checked={metasMotoras.includes(m)} onChange={() => toggleItem(metasMotoras, setMetasMotoras, m)} className="hidden" />
                        <div className={`w-5 h-5 rounded-md flex items-center justify-center border-2 ${metasMotoras.includes(m) ? 'bg-indigo-600 border-indigo-600 text-white' : 'border-slate-300'}`}><i className="fas fa-check text-[10px]"></i></div>
                        <span className="text-sm font-bold text-slate-600 dark:text-slate-300">{m}</span>
                      </label>
                    ))}
                  </div>
                </div>
                <div>
                  <h4 className="text-[11px] font-black text-cyan-500 uppercase tracking-widest mb-6 flex items-center gap-2"><i className="fas fa-wind"></i> Metas Respiratórias</h4>
                  <div className="grid grid-cols-1 gap-2">
                    {METAS_RESPIRATORIAS.map(m => (
                      <label key={m} className={`flex items-center gap-3 p-4 rounded-2xl border-2 transition-all cursor-pointer ${metasResp.includes(m) ? 'bg-cyan-50 border-cyan-500 dark:bg-cyan-900/20' : 'bg-slate-50 dark:bg-slate-900 border-transparent'}`}>
                        <input type="checkbox" checked={metasResp.includes(m)} onChange={() => toggleItem(metasResp, setMetasResp, m)} className="hidden" />
                        <div className={`w-5 h-5 rounded-md flex items-center justify-center border-2 ${metasResp.includes(m) ? 'bg-cyan-600 border-cyan-600 text-white' : 'border-slate-300'}`}><i className="fas fa-check text-[10px]"></i></div>
                        <span className="text-sm font-bold text-slate-600 dark:text-slate-300">{m}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
              <button type="button" onClick={() => setActiveSection('avaliacao')} className="mt-12 w-full py-4 bg-emerald-600 text-white rounded-2xl font-bold text-xs uppercase shadow-lg hover:bg-emerald-700 transition-all">Próxima Etapa</button>
            </div>
          </div>
        )}

        {/* SEÇÃO 3: AVALIAÇÃO CLÍNICA */}
        {activeSection === 'avaliacao' && (
          <div className="space-y-10 animate-slideUp">
            {/* Neurológica */}
            <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-10 border border-slate-200 dark:border-slate-700 shadow-sm">
              <h4 className="text-[11px] font-black text-indigo-500 uppercase tracking-widest mb-8 flex items-center gap-2"><i className="fas fa-brain"></i> Sistema Neurológico</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                <div className="space-y-4">
                  <p className="text-sm font-bold dark:text-white mb-4">Paciente sob sedação?</p>
                  <div className="flex gap-4">
                    <button type="button" onClick={() => {setIsSedado(true); setGlasgow('');}} className={`flex-1 py-4 rounded-2xl font-black text-[10px] uppercase border-2 transition-all ${isSedado === true ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-700 text-slate-400'}`}>Sim (RASS)</button>
                    <button type="button" onClick={() => {setIsSedado(false); setRass('');}} className={`flex-1 py-4 rounded-2xl font-black text-[10px] uppercase border-2 transition-all ${isSedado === false ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-700 text-slate-400'}`}>Não (Glasgow)</button>
                  </div>
                </div>
                <div className="animate-fadeIn min-h-[80px]">
                  {isSedado === true && (
                    <select value={rass} onChange={e => setRass(e.target.value)} className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-2xl outline-none font-bold">
                      <option value="">Selecione RASS...</option>
                      <option value="+4">Combativo (+4)</option>
                      <option value="0">Alerta/Calmo (0)</option>
                      <option value="-5">Sedação Profunda (-5)</option>
                    </select>
                  )}
                  {isSedado === false && (
                    <select value={glasgow} onChange={e => setGlasgow(e.target.value)} className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-2xl outline-none font-bold">
                      <option value="">Score de Glasgow...</option>
                      {Array.from({length: 13}, (_, i) => 15 - i).map(v => <option key={v} value={v}>{v} pontos</option>)}
                    </select>
                  )}
                </div>
              </div>
            </div>

            {/* Respiratória */}
            <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-10 border border-slate-200 dark:border-slate-700 shadow-sm">
              <h4 className="text-[11px] font-black text-cyan-500 uppercase tracking-widest mb-8 flex items-center gap-2"><i className="fas fa-lungs"></i> Sistema Respiratório</h4>
              <div className="space-y-10">
                <div>
                  <p className="text-sm font-bold dark:text-white mb-4">Suporte Ventilatório Atual:</p>
                  <div className="flex flex-wrap gap-3">
                    <button type="button" onClick={() => {setIsVM(true); setHasOutroDisp(null);}} className={`px-8 py-3 rounded-xl font-bold text-[10px] uppercase border-2 transition-all ${isVM === true ? 'bg-cyan-600 border-cyan-600 text-white' : 'bg-slate-50 dark:bg-slate-900 border-slate-100 dark:border-slate-700 text-slate-400'}`}>Em VM</button>
                    <button type="button" onClick={() => {setIsVM(false); setHasOutroDisp(true);}} className={`px-8 py-3 rounded-xl font-bold text-[10px] uppercase border-2 transition-all ${isVM === false && hasOutroDisp === true ? 'bg-cyan-600 border-cyan-600 text-white' : 'bg-slate-50 dark:bg-slate-900 border-slate-100 dark:border-slate-700 text-slate-400'}`}>Dispositivo O2</button>
                    <button type="button" onClick={() => {setIsVM(false); setHasOutroDisp(false);}} className={`px-8 py-3 rounded-xl font-bold text-[10px] uppercase border-2 transition-all ${isVM === false && hasOutroDisp === false ? 'bg-emerald-600 border-emerald-600 text-white' : 'bg-slate-50 dark:bg-slate-900 border-slate-100 dark:border-slate-700 text-slate-400'}`}>Ar Ambiente</button>
                  </div>
                </div>

                {isVM === true && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-fadeIn">
                    <input value={modoVM} onChange={e => setModoVM(e.target.value)} placeholder="Modo Ventilatório (Ex: PCV)" className="w-full px-5 py-4 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-2xl outline-none font-bold" />
                    <input value={parametrosVM} onChange={e => setParametrosVM(e.target.value)} placeholder="FiO2, PEEP, Pinsp..." className="w-full px-5 py-4 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-2xl outline-none" />
                  </div>
                )}

                {hasOutroDisp === true && (
                  <select value={qualDisp} onChange={e => setQualDisp(e.target.value)} className="w-full px-5 py-4 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-2xl outline-none font-bold animate-fadeIn">
                    <option value="">Selecione dispositivo...</option>
                    <option value="Cateter O2">Cateter Nasal</option>
                    <option value="VNI">VNI (BIPAP/CPAP)</option>
                    <option value="CAFN">CAFN</option>
                    <option value="TQT em O2">TQT com O2</option>
                  </select>
                )}
              </div>
            </div>

            {/* Relatório de Plantão */}
            <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-10 border border-slate-200 dark:border-slate-700 shadow-sm">
              <div className="flex items-center justify-between mb-6">
                 <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Relatório por Turno</h4>
                 <div className="flex gap-1 bg-slate-100 dark:bg-slate-900 p-1 rounded-xl">
                   {(['Manhã', 'Tarde', 'Noite'] as const).map(t => (
                     <button key={t} type="button" onClick={() => setObsTab(t)} className={`px-4 py-2 rounded-lg text-[9px] font-bold uppercase transition-all ${obsTab === t ? 'bg-white dark:bg-slate-800 shadow-sm text-indigo-600' : 'text-slate-400'}`}>{t}</button>
                   ))}
                 </div>
              </div>
              <textarea value={obs[obsTab]} onChange={e => setObs({...obs, [obsTab]: e.target.value})} rows={5} className="w-full p-6 bg-slate-50 dark:bg-slate-950/50 border border-slate-100 dark:border-slate-800 rounded-3xl text-sm outline-none resize-none" placeholder={`Ocorrências da ${obsTab.toLowerCase()}...`} />
            </div>
            
            <button type="button" onClick={() => setActiveSection('ocorrencias')} className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold text-xs uppercase shadow-lg hover:bg-indigo-700 transition-all">Próxima Etapa</button>
          </div>
        )}

        {/* SEÇÃO 4: OCORRÊNCIAS - RESTAURAÇÃO COMPLETA */}
        {activeSection === 'ocorrencias' && (
          <div className="space-y-8 animate-slideUp">
            <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-10 border border-slate-200 dark:border-slate-700 shadow-sm">
              <h3 className="text-xl font-display font-bold text-rose-600 mb-10 flex items-center gap-3">Controle de Ocorrências</h3>
              
              <div className="space-y-8">
                {/* Se NÃO for Ar Ambiente, mostra perguntas clínicas de VM */}
                {!isArAmbiente && (
                  <div className="space-y-8 animate-fadeIn">
                    
                    {/* TRE */}
                    <div className="p-8 rounded-[2rem] bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 flex flex-col md:flex-row gap-8 items-center">
                      <div className="w-full md:w-64"><p className="font-bold text-sm">Elegível para TRE?</p></div>
                      <div className="flex gap-4">
                        <button type="button" onClick={() => {setTreElegivel(true); setDataTre(new Date().toLocaleDateString('pt-BR'));}} className={`px-10 py-3 rounded-xl font-black text-[10px] uppercase border-2 transition-all ${treElegivel === true ? 'bg-indigo-600 border-indigo-600 text-white shadow-md' : 'bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-700 text-slate-400'}`}>SIM</button>
                        <button type="button" onClick={() => {setTreElegivel(false); setDataTre('');}} className={`px-10 py-3 rounded-xl font-black text-[10px] uppercase border-2 transition-all ${treElegivel === false ? 'bg-rose-600 border-rose-600 text-white' : 'bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-700 text-slate-400'}`}>NÃO</button>
                      </div>
                      {treElegivel === true && <div className="animate-fadeIn px-5 py-2 bg-indigo-50 dark:bg-indigo-900/40 rounded-full text-indigo-600 font-bold text-[10px]">Realizado em: {dataTre}</div>}
                      {treElegivel === false && <input value={motivoNaoTre} onChange={e => setMotivoNaoTre(e.target.value)} placeholder="Descreva o motivo..." className="flex-1 px-4 py-3 bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-xl text-xs" />}
                    </div>

                    {/* Fim de VM */}
                    <div className="p-8 rounded-[2rem] bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 flex flex-col md:flex-row gap-8 items-center">
                      <div className="w-full md:w-64"><p className="font-bold text-sm">Fim de VM no plantão?</p></div>
                      <div className="flex gap-4">
                        <button type="button" onClick={() => setFimVM(true)} className={`px-10 py-3 rounded-xl font-black text-[10px] uppercase border-2 transition-all ${fimVM === true ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-700 text-slate-400'}`}>SIM</button>
                        <button type="button" onClick={() => {setFimVM(false); setMotivoFimVM('');}} className={`px-10 py-3 rounded-xl font-black text-[10px] uppercase border-2 transition-all ${fimVM === false ? 'bg-emerald-600 border-emerald-600 text-white' : 'bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-700 text-slate-400'}`}>NÃO</button>
                      </div>
                      {fimVM === true && (
                        <div className="flex-1 animate-fadeIn">
                          <select value={motivoFimVM} onChange={e => setMotivoFimVM(e.target.value)} className="w-full px-4 py-3 bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-xl text-xs font-bold">
                            <option value="">Selecione desfecho...</option>
                            <option value="Extubação">Extubação Planejada</option>
                            <option value="Óbito">Óbito</option>
                            <option value="Extubação Acidental">Extubação Acidental</option>
                            <option value="Decanulação">Decanulação</option>
                          </select>
                        </div>
                      )}
                    </div>

                    {/* Falha de Extubação */}
                    <div className="p-8 rounded-[2rem] bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 flex flex-col md:flex-row gap-8 items-center">
                      <div className="w-full md:w-64"><p className="font-bold text-sm">Houve Falha de Extubação?</p></div>
                      <div className="flex gap-4">
                        <button type="button" onClick={() => {setFalhaExtubacao(true); setDataFalhaExt(new Date().toLocaleDateString('pt-BR'));}} className={`px-10 py-3 rounded-xl font-black text-[10px] uppercase border-2 transition-all ${falhaExtubacao === true ? 'bg-rose-600 border-rose-600 text-white' : 'bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-700 text-slate-400'}`}>SIM</button>
                        <button type="button" onClick={() => {setFalhaExtubacao(false); setDataFalhaExt(''); setMotivoFalhaExt('');}} className={`px-10 py-3 rounded-xl font-black text-[10px] uppercase border-2 transition-all ${falhaExtubacao === false ? 'bg-emerald-600 border-emerald-600 text-white' : 'bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-700 text-slate-400'}`}>NÃO</button>
                      </div>
                      {falhaExtubacao === true && (
                        <input value={motivoFalhaExt} onChange={e => setMotivoFalhaExt(e.target.value)} placeholder="Descreva o motivo (Ex: Estridor)..." className="flex-1 px-4 py-3 bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-xl text-xs" />
                      )}
                    </div>

                    {/* Aspiração */}
                    <div className="p-8 rounded-[2rem] bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 flex flex-col md:flex-row gap-8 items-center">
                      <div className="w-full md:w-64"><p className="font-bold text-sm">Houve Aspiração Traqueal?</p></div>
                      <div className="flex gap-4">
                        <button type="button" onClick={() => {setHouveAspiracao(true); setDataAspiracao(new Date().toLocaleString('pt-BR'));}} className={`px-10 py-3 rounded-xl font-black text-[10px] uppercase border-2 transition-all ${houveAspiracao === true ? 'bg-indigo-600 border-indigo-600 text-white shadow-md' : 'bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-700 text-slate-400'}`}>SIM</button>
                        <button type="button" onClick={() => {setHouveAspiracao(false); setDataAspiracao('');}} className={`px-10 py-3 rounded-xl font-black text-[10px] uppercase border-2 transition-all ${houveAspiracao === false ? 'bg-slate-800 text-white' : 'bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-700 text-slate-400'}`}>NÃO</button>
                      </div>
                      {houveAspiracao && <div className="flex-1 animate-fadeIn px-5 py-3 bg-indigo-50 dark:bg-indigo-900/40 rounded-xl text-indigo-600 font-bold text-[10px]">Data/Hora: {dataAspiracao}</div>}
                    </div>

                  </div>
                )}

                {/* DESFECHO DO PLANTÃO - OCULTAR SE MOTIVO FIM VM FOR ÓBITO */}
                {motivoFimVM !== 'Óbito' && (
                  <div className="p-8 rounded-[2.5rem] bg-slate-100 dark:bg-slate-950/40 border-2 border-slate-200 dark:border-slate-800 space-y-6 animate-fadeIn">
                    <p className="font-bold text-sm uppercase tracking-widest text-slate-700 dark:text-slate-200">Desfecho Final do Plantão</p>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      {(['Nenhum', 'Alta', 'Evasão', 'Óbito'] as const).map(d => (
                        <button key={d} type="button" onClick={() => {setDesfechoPlantao(d); setDataDesfecho(d !== 'Nenhum' ? new Date().toLocaleString('pt-BR') : '');}} className={`py-4 rounded-2xl font-black text-[10px] uppercase border-2 transition-all ${desfechoPlantao === d ? 'bg-indigo-600 border-indigo-600 text-white shadow-lg' : 'bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-700 text-slate-400'}`}>{d === 'Nenhum' ? 'Continuante' : d}</button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              <button type="button" onClick={() => setActiveSection('recomendacoes')} className="mt-12 w-full py-4 bg-rose-600 text-white rounded-2xl font-bold text-xs uppercase shadow-lg hover:bg-rose-700 transition-all">Próxima Etapa</button>
            </div>
          </div>
        )}

        {/* SEÇÃO 5: CONDUTAS */}
        {activeSection === 'recomendacoes' && (
          <div className="space-y-10 animate-slideUp">
            <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-10 border border-slate-200 dark:border-slate-700 shadow-sm">
              <h3 className="text-xl font-display font-bold text-emerald-600 mb-10">Condutas Realizadas</h3>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                <div className="space-y-4">
                  <h4 className="text-[10px] font-black text-indigo-500 uppercase px-4 py-2 bg-indigo-50 dark:bg-indigo-900/30 rounded-lg w-fit">Fisioterapia Motora</h4>
                  <div className="space-y-2">
                    {CONDUTAS_MOTORAS.map(c => (
                      <label key={c} className={`flex items-center gap-3 p-4 rounded-xl border transition-all cursor-pointer ${recomendaMotoras.includes(c) ? 'bg-indigo-50/50 border-indigo-400' : 'bg-slate-50 dark:bg-slate-900 border-transparent'}`}>
                        <input type="checkbox" checked={recomendaMotoras.includes(c)} onChange={() => toggleItem(recomendaMotoras, setRecomendaMotoras, c)} className="w-5 h-5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500" />
                        <span className="text-sm font-bold text-slate-700 dark:text-slate-200">{c}</span>
                      </label>
                    ))}
                  </div>
                </div>
                <div className="space-y-4">
                  <h4 className="text-[10px] font-black text-cyan-500 uppercase px-4 py-2 bg-cyan-50 dark:bg-cyan-900/30 rounded-lg w-fit">Fisioterapia Respiratória</h4>
                  <div className="space-y-2">
                    {CONDUTAS_RESPIRATORIAS.map(c => (
                      <label key={c} className={`flex items-center gap-3 p-4 rounded-xl border transition-all cursor-pointer ${recomendaResp.includes(c) ? 'bg-cyan-50/50 border-cyan-400' : 'bg-slate-50 dark:bg-slate-900 border-transparent'}`}>
                        <input type="checkbox" checked={recomendaResp.includes(c)} onChange={() => toggleItem(recomendaResp, setRecomendaResp, c)} className="w-5 h-5 rounded border-slate-300 text-cyan-600 focus:ring-cyan-500" />
                        <span className="text-sm font-bold text-slate-700 dark:text-slate-200">{c}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>

              {errorMsg && <div className="mt-8 p-4 bg-rose-50 text-rose-600 rounded-xl font-bold text-center border border-rose-100">{errorMsg}</div>}

              <div className="flex items-center justify-end gap-6 mt-12 pt-8 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={onBack} className="px-10 py-4 text-slate-400 font-bold text-xs uppercase tracking-widest hover:bg-slate-100 rounded-2xl transition-all">Descartar</button>
                <button 
                  type="submit" 
                  disabled={isSubmitting || !selectedPatient || !turno}
                  className="px-16 py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-bold text-xs uppercase tracking-[0.2em] shadow-xl flex items-center gap-4 active:scale-95 disabled:opacity-30 transition-all"
                >
                  {isSubmitting ? <i className="fas fa-circle-notch fa-spin"></i> : <i className="fas fa-cloud-upload-alt"></i>}
                  Finalizar Evolução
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
