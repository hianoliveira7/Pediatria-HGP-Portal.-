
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

  // Identificação e Equipe
  const [medico, setMedico] = useState('');
  const [enfermeiro, setEnfermeiro] = useState('');
  const [hda, setHda] = useState('');
  const [nivelIndependencia, setNivelIndependencia] = useState('DEPENDENTE');

  // Metas
  const [metasMotoras, setMetasMotoras] = useState<string[]>([]);
  const [metasResp, setMetasResp] = useState<string[]>([]);

  // Avaliação Neurológica
  const [isSedado, setIsSedado] = useState<boolean | null>(null);
  const [rass, setRass] = useState('');
  const [glasgow, setGlasgow] = useState('');

  // Avaliação Cardiovascular
  const [ritmoCardiaco, setRitmoCardiaco] = useState('SINUSAL');
  const [hemodinamica, setHemodinamica] = useState('ESTÁVEL');
  const [dvas, setDvas] = useState('SEM USO DE DVA');

  // Avaliação Respiratória
  const [isVM, setIsVM] = useState<boolean | null>(null);
  const [modoVM, setModoVM] = useState('');
  const [parametrosVM, setParametrosVM] = useState('');
  const [hasOutroDisp, setHasOutroDisp] = useState<boolean | null>(null);
  const [qualDisp, setQualDisp] = useState('');
  const [marcadoresResp, setMarcadoresResp] = useState('');
  const [padraoResp, setPadraoResp] = useState('EUPNEIA');
  const [spo2, setSpo2] = useState('');
  const [esforcoResp, setEsforcoResp] = useState('AUSENTE');
  const [auscultaPulmonar, setAuscultaPulmonar] = useState('');

  // Funcional e Imagem
  const [forcaMuscular, setForcaMuscular] = useState('');
  const [examesImagem, setExamesImagem] = useState('');
  const [raioX, setRaioX] = useState('');

  // Observações por Turno
  const [obs, setObs] = useState({ 'Manhã': '', 'Tarde': '', 'Noite': '' });

  // Ocorrências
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

  // Desfecho Final
  const [desfechoPlantao, setDesfechoPlantao] = useState<'Nenhum' | 'Alta' | 'Evasão' | 'Óbito'>('Nenhum');
  const [dataDesfecho, setDataDesfecho] = useState('');

  // Condutas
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
    let sbar = `EVOLUÇÃO DE FISIOTERAPIA - SBAR\n\n`;
    
    sbar += `${divider}SITUAÇÃO\n${divider}`;
    sbar += `LEITO: ${selectedPatient?.leito || 'N/I'}\n`;
    sbar += `PACIENTE: ${selectedPatient?.patient_name?.toUpperCase() || 'N/I'}\n`;
    sbar += `EQUIPE: Med: ${medico || 'N/I'} | Enf: ${enfermeiro || 'N/I'}\n`;
    sbar += `IMS ATUAL: ${selectedPatient?.ims_score || '0.0'}\n`;
    sbar += `NÍVEL DE INDEPENDÊNCIA: ${nivelIndependencia}\n\n`;
    sbar += `DIAGNÓSTICO PRINCIPAL:\n${selectedPatient?.diagnostico || 'Não informado'}\n\n`;
    sbar += `HDA:\n${hda || 'Não informada'}\n\n`;

    sbar += `${divider}BREVE HISTÓRICO\n${divider}`;
    sbar += `METAS MOTORAS: ${metasMotoras.join(', ') || 'Manutenção'}\n`;
    sbar += `METAS RESP: ${metasResp.join(', ') || 'Higiene brônquica'}\n\n`;
    sbar += `SUPORTE RESPIRATÓRIO:\n`;
    sbar += isVM ? `EM VM DESDE: ${selectedPatient?.data_intubacao || 'N/I'} | MODO: ${modoVM || 'N/I'}\n` : `RESPIRAÇÃO ESPONTÂNEA | SUPORTE: ${qualDisp || 'Ar Ambiente'}\n`;
    
    if (fimVM) sbar += `DESFECHO VM: ${motivoFimVM} no plantão.\n`;
    if (falhaExtubacao) sbar += `FALHA DE EXTUBAÇÃO: Sim - ${motivoFalhaExt}\n`;
    sbar += `RAIO X DE TÓRAX: ${raioX || 'N/I'}\n\n`;

    sbar += `${divider}AVALIAÇÃO ATUAL\n${divider}`;
    sbar += `NEURO: Glasgow: ${glasgow || 'N/I'} | RASS: ${rass || 'N/I'}\n`;
    sbar += `CARDIO: Ritmo: ${ritmoCardiaco} | Hemod: ${hemodinamica} | DVA: ${dvas}\n`;
    sbar += `RESP: Padrão: ${padraoResp} | SpO2: ${spo2} | Esforço: ${esforcoResp} | Ausculta: ${auscultaPulmonar}\n`;
    sbar += `FUNCIONAL: ${forcaMuscular || 'N/I'}\n\n`;

    sbar += `EVOLUÇÕES POR PERÍODO:\n`;
    sbar += `Manhã: ${obs['Manhã'] || 'N/I'}\n`;
    sbar += `Tarde: ${obs['Tarde'] || 'N/I'}\n`;
    sbar += `Noite: ${obs['Noite'] || 'N/I'}\n\n`;

    sbar += `${divider}RECOMENDAÇÃO/CONDUTA\n${divider}`;
    sbar += `CONDUTA MOTORA: ${recomendaMotoras.join(', ') || 'Posicionamento'}\n`;
    sbar += `CONDUTA RESP: ${recomendaResp.join(', ') || 'Monitorização'}\n`;
    
    if (desfechoPlantao !== 'Nenhum') {
      sbar += `\nDESFECHO FINAL: ${desfechoPlantao.toUpperCase()} em ${dataDesfecho}\n`;
    }

    return sbar;
  };

  const handleFinish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatient) return;
    setIsSubmitting(true);
    setErrorMsg(null);

    // Mapeamento correto de colunas para o banco de dados (Snake Case)
    const payload = {
      admission_id: selectedPatient.id,
      posto,
      turno,
      medico: medico || null,
      enfermeiro: enfermeiro || null,
      hda: hda || null,
      nivel_independencia: nivelIndependencia,
      metas_motoras: metasMotoras,
      metas_resp: metasResp,
      is_sedado: isSedado,
      rass: rass || null,
      glasgow: glasgow || null,
      ritmo_cardiaco: ritmoCardiaco,
      hemodinamica,
      dvas: dvas || 'SEM USO',
      is_vm: isVM,
      modo_vm: modoVM || null,
      parametros_vm: parametrosVM || null,
      outro_disp: hasOutroDisp ? qualDisp : (isVM ? null : 'Ar Ambiente'),
      marcadores_resp: marcadoresResp || null,
      padrao_resp: padraoResp,
      spo2: spo2 || null,
      esforco_resp: esforcoResp,
      ausculta_pulmonar: auscultaPulmonar || null, // Corrigido de 'ausculta' para 'ausculta_pulmonar'
      forca_muscular: forcaMuscular || null,
      exames_imagem: examesImagem || null,
      raio_x: raioX || null,
      obs_manha: obs['Manhã'] || null,
      obs_tarde: obs['Tarde'] || null,
      obs_noite: obs['Noite'] || null,
      tre_elegivel: treElegivel,
      data_tre: dataTre || null,
      motivo_nao_tre: motivoNaoTre || null,
      fim_vm: fimVM,
      motivo_fim_vm: motivoFimVM || null,
      falha_extubacao: falhaExtubacao,
      data_falha_ext: dataFalhaExt || null,
      motivo_falha_ext: motivoFalhaExt || null,
      houve_aspiracao: houveAspiracao,
      data_aspiracao: dataAspiracao || null,
      desfecho_plantao: desfechoPlantao,
      data_desfecho: dataDesfecho || null,
      condutas_motoras: recomendaMotoras,
      condutas_resp: recomendaResp,
      created_at: new Date().toISOString()
    };

    try {
      await saveEvolution(payload);
      const generatedReport = generateSBAR();
      setReportText(generatedReport);
      setShowReport(true);
      setIsSubmitting(false);
    } catch (err: any) {
      console.error("Erro Supabase:", err);
      // Exibe mensagem de erro técnica detalhada para o usuário caso falte alguma coluna
      setErrorMsg(`Erro de Salvamento: ${err.message || 'Verifique a conexão ou permissões no banco.'}`);
      setIsSubmitting(false);
    }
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
                <h2 className="text-2xl font-display font-bold text-slate-800 dark:text-white leading-none">Relatório Gerado</h2>
                <p className="text-xs text-slate-400 font-bold mt-2 uppercase tracking-widest">SBAR Pronto para Cópia</p>
              </div>
              <div className="w-14 h-14 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center text-2xl"><i className="fas fa-clipboard-check"></i></div>
            </div>

            <div className="relative group">
              <pre className="w-full p-8 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-3xl text-[13px] font-mono leading-relaxed text-slate-700 dark:text-slate-300 overflow-x-auto whitespace-pre-wrap max-h-[600px]">
                {reportText}
              </pre>
              <button onClick={() => { navigator.clipboard.writeText(reportText); setCopied(true); setTimeout(() => setCopied(false), 2000); }} className={`absolute top-4 right-4 px-6 py-3 rounded-xl font-bold text-xs uppercase transition-all shadow-lg ${copied ? 'bg-emerald-500 text-white' : 'bg-indigo-600 text-white hover:bg-indigo-700'}`}>
                {copied ? <><i className="fas fa-check mr-2"></i> Copiado!</> : <><i className="fas fa-copy mr-2"></i> Copiar SBAR</>}
              </button>
            </div>
            
            <div className="flex gap-4 mt-8">
              <button onClick={onBack} className="flex-1 py-4 bg-slate-900 text-white rounded-2xl font-bold text-xs uppercase hover:bg-slate-800 transition-all">Voltar ao Início</button>
              <button onClick={() => setShowReport(false)} className="flex-1 py-4 bg-white border border-slate-200 text-slate-600 rounded-2xl font-bold text-xs uppercase hover:bg-slate-50 transition-all">Editar Evolução</button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const navItems = [
    { id: 'identificacao', label: 'Identificação', icon: 'fas fa-id-card' },
    { id: 'avaliacao', label: 'Avaliação Clínica', icon: 'fas fa-stethoscope' },
    { id: 'ocorrencias', label: 'Ocorrências', icon: 'fas fa-exclamation-circle' },
    { id: 'periodo', label: 'Turno', icon: 'fas fa-clock' },
    { id: 'recomendacoes', label: 'Condutas', icon: 'fas fa-clipboard-check' },
  ];

  return (
    <div className="flex flex-col h-full animate-fadeIn pb-24 relative">
      <div className="flex flex-wrap gap-2 mb-8 bg-white/40 dark:bg-slate-900/40 p-2 rounded-2xl border border-white/20 sticky top-0 z-40 backdrop-blur-md">
        {navItems.map(item => (
          <button key={item.id} type="button" onClick={() => setActiveSection(item.id)} className={`flex-1 min-w-[120px] py-3 px-4 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 border-2 ${activeSection === item.id ? 'bg-indigo-600 border-indigo-600 text-white shadow-lg scale-[1.02]' : 'bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-700 text-slate-400 hover:border-indigo-200'}`}>
            <i className={item.icon}></i> {item.label}
          </button>
        ))}
      </div>

      <form onSubmit={handleFinish} className="space-y-10 max-w-5xl mx-auto w-full">
        
        {/* SEÇÃO 1: IDENTIFICAÇÃO E EQUIPE */}
        {activeSection === 'identificacao' && (
          <div className="space-y-6 animate-slideUp">
            <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-10 border border-slate-200 dark:border-slate-700 shadow-sm">
              <h3 className="text-xl font-display font-bold text-indigo-600 mb-8 flex items-center gap-3">Identificação e Equipe</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
                <div className="relative">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block">Buscar Paciente</label>
                  {!selectedPatient ? (
                    <div className="relative">
                      <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="w-full pl-12 pr-4 py-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-500" placeholder="Nome do paciente..." />
                      {showSuggestions && suggestions.length > 0 && (
                        <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-slate-800 border border-slate-100 rounded-2xl shadow-2xl z-50 overflow-hidden">
                          {suggestions.map(p => (
                            <button key={p.id} type="button" onClick={() => setSelectedPatient(p)} className="w-full px-5 py-4 text-left hover:bg-indigo-50 dark:hover:bg-indigo-900/20 border-b last:border-0 font-bold text-sm dark:text-white">
                              {p.patient_name} (Leito {p.leito})
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="p-4 bg-indigo-50 dark:bg-indigo-900/30 rounded-2xl border border-indigo-100 dark:border-indigo-800 flex items-center justify-between">
                      <div>
                        <span className="font-bold text-slate-800 dark:text-white">{selectedPatient.patient_name}</span>
                        <p className="text-[10px] font-bold text-indigo-500 uppercase">Leito {selectedPatient.leito} • Posto {selectedPatient.posto}</p>
                      </div>
                      <button type="button" onClick={() => setSelectedPatient(null)} className="text-rose-500 hover:bg-rose-50 p-2 rounded-lg transition-all"><i className="fas fa-times-circle text-xl"></i></button>
                    </div>
                  )}
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block">Turno da Evolução</label>
                  <select required value={turno} onChange={e => setTurno(e.target.value)} className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 rounded-2xl font-bold dark:text-white outline-none focus:ring-2 focus:ring-indigo-500">
                    <option value="">Selecione...</option>
                    <option value="Manhã">Manhã</option>
                    <option value="Tarde">Tarde</option>
                    <option value="Noite">Noite</option>
                  </select>
                </div>
              </div>

              {selectedPatient && (
                <div className="space-y-8 animate-fadeIn">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-8 border-t border-slate-100 dark:border-slate-700">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Médico Responsável</label>
                      <input value={medico} onChange={e => setMedico(e.target.value)} type="text" className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-950 border border-slate-100 rounded-2xl text-sm outline-none focus:ring-2 focus:ring-indigo-500" placeholder="Nome do médico" />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Enfermeiro Responsável</label>
                      <input value={enfermeiro} onChange={e => setEnfermeiro(e.target.value)} type="text" className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-950 border border-slate-100 rounded-2xl text-sm outline-none focus:ring-2 focus:ring-indigo-500" placeholder="Nome do enfermeiro" />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="p-5 bg-indigo-50/30 dark:bg-indigo-900/10 rounded-3xl border border-indigo-100 dark:border-indigo-800">
                      <p className="text-[9px] font-bold text-indigo-500 uppercase mb-2 tracking-widest">Diagnóstico de Admissão</p>
                      <p className="text-sm font-medium text-slate-700 dark:text-slate-300 leading-relaxed">{selectedPatient.diagnostico || 'Não informado'}</p>
                    </div>
                    <div className="p-5 bg-slate-50 dark:bg-slate-900/50 rounded-3xl border border-slate-100 dark:border-slate-800">
                      <p className="text-[9px] font-bold text-slate-400 uppercase mb-2 tracking-widest">Comorbidades</p>
                      <p className="text-sm italic text-slate-500 dark:text-slate-400 leading-relaxed">{selectedPatient.comorbidades || 'Sem antecedentes informados'}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block">História da Doença Atual (HDA)</label>
                      <textarea value={hda} onChange={e => setHda(e.target.value)} rows={4} className="w-full p-5 bg-slate-50 dark:bg-slate-950 border border-slate-100 rounded-2xl text-sm outline-none focus:ring-2 focus:ring-indigo-500" placeholder="Resumo do quadro atual..." />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block">Nível de Independência</label>
                      <select value={nivelIndependencia} onChange={e => setNivelIndependencia(e.target.value)} className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 rounded-2xl font-bold dark:text-white outline-none focus:ring-2 focus:ring-indigo-500">
                        <option value="DEPENDENTE">DEPENDENTE</option>
                        <option value="SEMI-DEPENDENTE">SEMI-DEPENDENTE</option>
                        <option value="INDEPENDENTE">INDEPENDENTE</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}
              <button type="button" onClick={() => setActiveSection('avaliacao')} className="mt-12 w-full py-4 bg-slate-900 text-white rounded-2xl font-bold text-xs uppercase shadow-lg hover:bg-slate-800 transition-all disabled:opacity-30" disabled={!selectedPatient || !turno}>Próxima Etapa</button>
            </div>
          </div>
        )}

        {/* SEÇÃO 2: AVALIAÇÃO CLÍNICA */}
        {activeSection === 'avaliacao' && (
          <div className="space-y-8 animate-slideUp">
            <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-10 border border-slate-200 dark:border-slate-700 shadow-sm">
              <h4 className="text-[11px] font-black text-indigo-500 uppercase mb-8 flex items-center gap-2"><i className="fas fa-brain"></i> Avaliação Neurológica</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-4">
                  <p className="text-sm font-bold dark:text-white">Escala de Sedação (RASS)</p>
                  <select value={rass} onChange={e => setRass(e.target.value)} className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 rounded-2xl font-bold outline-none">
                    <option value="">Selecione RASS...</option>
                    <option value="RASS +4">RASS +4 (Combativo)</option>
                    <option value="RASS 0">RASS 0 (Alerta e Calmo)</option>
                    <option value="RASS -5">RASS -5 (Não desperta)</option>
                  </select>
                </div>
                <div className="space-y-4">
                  <p className="text-sm font-bold dark:text-white">Escala de Glasgow</p>
                  <select value={glasgow} onChange={e => setGlasgow(e.target.value)} className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 rounded-2xl font-bold outline-none">
                    <option value="">Selecione Glasgow...</option>
                    {Array.from({length: 13}, (_, i) => 15 - i).map(v => <option key={v} value={`${v} pontos`}>{v} pontos</option>)}
                  </select>
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-10 border border-slate-200 dark:border-slate-700 shadow-sm">
              <h4 className="text-[11px] font-black text-rose-500 uppercase mb-8 flex items-center gap-2"><i className="fas fa-heartbeat"></i> Avaliação Cardiovascular</h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-2">Ritmo Cardíaco</label>
                  <input value={ritmoCardiaco} onChange={e => setRitmoCardiaco(e.target.value)} className="w-full p-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 rounded-xl font-bold" />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-2">Hemodinâmica</label>
                  <select value={hemodinamica} onChange={e => setHemodinamica(e.target.value)} className="w-full p-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 rounded-xl font-bold">
                    <option value="ESTÁVEL">ESTÁVEL</option>
                    <option value="INSTÁVEL">INSTÁVEL</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-2">DVA</label>
                  <input value={dvas} onChange={e => setDvas(e.target.value)} className="w-full p-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 rounded-xl font-bold" placeholder="Ex: Noradrenalina" />
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-10 border border-slate-200 dark:border-slate-700 shadow-sm">
              <h4 className="text-[11px] font-black text-cyan-500 uppercase mb-8 flex items-center gap-2"><i className="fas fa-lungs"></i> Avaliação Respiratória</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
                <div>
                  <p className="text-sm font-bold dark:text-white mb-4">Suporte Ventilatório</p>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => setIsVM(true)} className={`px-6 py-3 rounded-xl border-2 transition-all font-bold text-xs ${isVM === true ? 'bg-cyan-600 border-cyan-600 text-white shadow-md' : 'border-slate-100 text-slate-400'}`}>Em VM</button>
                    <button type="button" onClick={() => {setIsVM(false); setHasOutroDisp(true);}} className={`px-6 py-3 rounded-xl border-2 transition-all font-bold text-xs ${isVM === false && hasOutroDisp ? 'bg-indigo-600 border-indigo-600 text-white shadow-md' : 'border-slate-100 text-slate-400'}`}>Oxigenioterapia</button>
                    <button type="button" onClick={() => {setIsVM(false); setHasOutroDisp(false);}} className={`px-6 py-3 rounded-xl border-2 transition-all font-bold text-xs ${isVM === false && !hasOutroDisp ? 'bg-emerald-600 border-emerald-600 text-white shadow-md' : 'border-slate-100 text-slate-400'}`}>Ar Ambiente</button>
                  </div>
                </div>
                <div className="space-y-4">
                  {isVM && (
                    <div className="grid grid-cols-2 gap-4 animate-fadeIn">
                      <input value={modoVM} onChange={e => setModoVM(e.target.value)} placeholder="Modo" className="p-4 border border-slate-100 rounded-xl bg-slate-50 font-bold text-xs" />
                      <input value={parametrosVM} onChange={e => setParametrosVM(e.target.value)} placeholder="Parâmetros" className="p-4 border border-slate-100 rounded-xl bg-slate-50 text-xs" />
                    </div>
                  )}
                  {hasOutroDisp && !isVM && (
                    <input value={qualDisp} onChange={e => setQualDisp(e.target.value)} placeholder="Qual dispositivo?" className="w-full p-4 border border-slate-100 rounded-xl bg-slate-50 font-bold text-xs" />
                  )}
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div><label className="text-[10px] font-bold text-slate-400 uppercase block mb-2">SpO2 (%)</label><input value={spo2} onChange={e => setSpo2(e.target.value)} className="w-full p-4 bg-slate-50 border border-slate-100 rounded-xl font-bold text-xs" /></div>
                <div><label className="text-[10px] font-bold text-slate-400 uppercase block mb-2">Esforço</label><input value={esforcoResp} onChange={e => setEsforcoResp(e.target.value)} className="w-full p-4 bg-slate-50 border border-slate-100 rounded-xl font-bold text-xs" /></div>
                <div><label className="text-[10px] font-bold text-slate-400 uppercase block mb-2">Padrão</label><input value={padraoResp} onChange={e => setPadraoResp(e.target.value)} className="w-full p-4 bg-slate-50 border border-slate-100 rounded-xl font-bold text-xs" /></div>
              </div>
              <div className="mt-6"><label className="text-[10px] font-bold text-slate-400 uppercase block mb-2">Ausculta Pulmonar</label><textarea value={auscultaPulmonar} onChange={e => setAuscultaPulmonar(e.target.value)} className="w-full p-4 bg-slate-50 border border-slate-100 rounded-xl text-xs" rows={2} /></div>
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-10 border border-slate-200 dark:border-slate-700 shadow-sm">
              <h4 className="text-[11px] font-black text-amber-500 uppercase mb-8 flex items-center gap-2"><i className="fas fa-running"></i> Funcionalidade e Imagem</h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                <div><label className="text-[10px] font-bold text-slate-400 uppercase block mb-2">Força Muscular</label><textarea value={forcaMuscular} onChange={e => setForcaMuscular(e.target.value)} className="w-full p-4 bg-slate-50 border border-slate-100 rounded-xl text-xs" rows={3} /></div>
                <div><label className="text-[10px] font-bold text-slate-400 uppercase block mb-2">Exames de Imagem</label><textarea value={examesImagem} onChange={e => setExamesImagem(e.target.value)} className="w-full p-4 bg-slate-50 border border-slate-100 rounded-xl text-xs" rows={3} /></div>
                <div><label className="text-[10px] font-bold text-slate-400 uppercase block mb-2">Raio X de Tórax</label><textarea value={raioX} onChange={e => setRaioX(e.target.value)} className="w-full p-4 bg-slate-50 border border-slate-100 rounded-xl text-xs" rows={3} /></div>
              </div>
            </div>
            <button type="button" onClick={() => setActiveSection('ocorrencias')} className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold text-xs uppercase shadow-lg hover:bg-indigo-700 transition-all">Próxima Etapa</button>
          </div>
        )}

        {/* SEÇÃO 3: OCORRÊNCIAS CLÍNICAS */}
        {activeSection === 'ocorrencias' && (
          <div className="space-y-8 animate-slideUp">
            <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-10 border border-slate-200 dark:border-slate-700 shadow-sm">
              <h3 className="text-xl font-display font-bold text-rose-600 mb-10 flex items-center gap-3">Controle de Ocorrências</h3>
              <div className="space-y-6">
                {!isArAmbiente && (
                  <div className="space-y-6 animate-fadeIn">
                    <div className="p-6 bg-slate-50 dark:bg-slate-900 border border-slate-100 rounded-[2rem] flex flex-col md:flex-row gap-6 items-center">
                      <p className="font-bold text-sm w-full md:w-64">Elegível para TRE?</p>
                      <div className="flex gap-4">
                        <button type="button" onClick={() => {setTreElegivel(true); setDataTre(new Date().toLocaleDateString('pt-BR'));}} className={`px-10 py-3 rounded-xl font-black text-[10px] border-2 transition-all ${treElegivel === true ? 'bg-indigo-600 border-indigo-600 text-white shadow-md' : 'bg-white text-slate-400'}`}>SIM</button>
                        <button type="button" onClick={() => {setTreElegivel(false); setDataTre('');}} className={`px-10 py-3 rounded-xl font-black text-[10px] border-2 transition-all ${treElegivel === false ? 'bg-rose-600 border-rose-600 text-white shadow-md' : 'bg-white text-slate-400'}`}>NÃO</button>
                      </div>
                      {treElegivel === false && <input value={motivoNaoTre} onChange={e => setMotivoNaoTre(e.target.value)} className="flex-1 p-3 border rounded-xl text-xs" placeholder="Motivo..." />}
                    </div>

                    <div className="p-6 bg-slate-50 dark:bg-slate-900 border border-slate-100 rounded-[2rem] flex flex-col md:flex-row gap-6 items-center">
                      <p className="font-bold text-sm w-full md:w-64">Fim de VM no Plantão?</p>
                      <div className="flex gap-4">
                        <button type="button" onClick={() => setFimVM(true)} className={`px-10 py-3 rounded-xl font-black text-[10px] border-2 transition-all ${fimVM === true ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-white text-slate-400'}`}>SIM</button>
                        <button type="button" onClick={() => {setFimVM(false); setMotivoFimVM('');}} className={`px-10 py-3 rounded-xl font-black text-[10px] border-2 transition-all ${fimVM === false ? 'bg-emerald-600 border-emerald-600 text-white' : 'bg-white text-slate-400'}`}>NÃO</button>
                      </div>
                      {fimVM === true && (
                        <select value={motivoFimVM} onChange={e => setMotivoFimVM(e.target.value)} className="flex-1 p-3 border rounded-xl text-xs font-bold outline-none">
                          <option value="">Selecione Desfecho...</option>
                          <option value="Extubação Planejada">Extubação Planejada</option>
                          <option value="Extubação Acidental">Extubação Acidental</option>
                          <option value="Decanulação">Decanulação</option>
                          <option value="Óbito">Óbito</option>
                        </select>
                      )}
                    </div>

                    <div className="p-6 bg-slate-50 dark:bg-slate-900 border border-slate-100 rounded-[2rem] flex flex-col md:flex-row gap-6 items-center">
                      <p className="font-bold text-sm w-full md:w-64">Falha de Extubação?</p>
                      <div className="flex gap-4">
                        <button type="button" onClick={() => {setFalhaExtubacao(true); setDataFalhaExt(new Date().toLocaleDateString('pt-BR'));}} className={`px-10 py-3 rounded-xl font-black text-[10px] border-2 transition-all ${falhaExtubacao === true ? 'bg-rose-600 border-rose-600 text-white' : 'bg-white text-slate-400'}`}>SIM</button>
                        <button type="button" onClick={() => {setFalhaExtubacao(false); setDataFalhaExt(''); setMotivoFalhaExt('');}} className={`px-10 py-3 rounded-xl font-black text-[10px] border-2 transition-all ${falhaExtubacao === false ? 'bg-emerald-600 border-emerald-600 text-white' : 'bg-white text-slate-400'}`}>NÃO</button>
                      </div>
                      {falhaExtubacao === true && <input value={motivoFalhaExt} onChange={e => setMotivoFalhaExt(e.target.value)} className="flex-1 p-3 border rounded-xl text-xs" placeholder="Causa da falha..." />}
                    </div>
                  </div>
                )}
                <div className="p-8 bg-slate-100 dark:bg-slate-950/50 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 space-y-6">
                  <p className="font-bold text-sm uppercase tracking-widest text-slate-700 dark:text-slate-200">Desfecho Geral do Plantão</p>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {(['Nenhum', 'Alta', 'Evasão', 'Óbito'] as const).map(d => (
                      <button key={d} type="button" onClick={() => {setDesfechoPlantao(d); setDataDesfecho(new Date().toLocaleString('pt-BR'));}} className={`py-4 rounded-2xl font-black text-[10px] uppercase border-2 transition-all ${desfechoPlantao === d ? 'bg-indigo-600 border-indigo-600 text-white shadow-lg' : 'bg-white dark:bg-slate-900 text-slate-400'}`}>{d === 'Nenhum' ? 'CONTINUANTE' : d}</button>
                    ))}
                  </div>
                </div>
              </div>
              <button type="button" onClick={() => setActiveSection('periodo')} className="mt-12 w-full py-4 bg-rose-600 text-white rounded-2xl font-bold text-xs uppercase shadow-lg hover:bg-rose-700 transition-all">Próxima Etapa</button>
            </div>
          </div>
        )}

        {/* SEÇÃO 4: EVOLUÇÃO POR PERÍODO */}
        {activeSection === 'periodo' && (
          <div className="space-y-8 animate-slideUp">
            <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-10 border border-slate-200 dark:border-slate-700 shadow-sm">
              <div className="flex items-center justify-between mb-8">
                <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Relatório por Turno</h4>
                <div className="flex gap-1 bg-slate-100 dark:bg-slate-950 p-1 rounded-xl">
                  {(['Manhã', 'Tarde', 'Noite'] as const).map(t => (
                    <button key={t} type="button" onClick={() => setObsTab(t)} className={`px-6 py-2 rounded-lg text-[9px] font-bold uppercase transition-all ${obsTab === t ? 'bg-white dark:bg-slate-800 shadow-sm text-indigo-600' : 'text-slate-400'}`}>{t}</button>
                  ))}
                </div>
              </div>
              <textarea value={obs[obsTab]} onChange={e => setObs({...obs, [obsTab]: e.target.value})} rows={12} className="w-full p-8 bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-900 rounded-[2rem] text-sm outline-none resize-none dark:text-white" placeholder={`Ocorrências detalhadas do turno da ${obsTab.toLowerCase()}...`} />
              <button type="button" onClick={() => setActiveSection('recomendacoes')} className="mt-8 w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold text-xs uppercase shadow-lg hover:bg-indigo-700 transition-all">Próxima Etapa</button>
            </div>
          </div>
        )}

        {/* SEÇÃO 5: CONDUTAS */}
        {activeSection === 'recomendacoes' && (
          <div className="space-y-10 animate-slideUp">
            <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-10 border border-slate-200 dark:border-slate-700 shadow-sm">
              <h3 className="text-xl font-display font-bold text-emerald-600 mb-10">Condutas e Plano Terapêutico</h3>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-12 mb-12">
                <div className="space-y-4">
                  <h4 className="text-[10px] font-black text-indigo-500 uppercase px-4 py-2 bg-indigo-50 dark:bg-indigo-900/30 rounded-lg w-fit">Fisioterapia Motora</h4>
                  <div className="space-y-2">
                    {CONDUTAS_MOTORAS.map(c => (
                      <label key={c} className={`flex items-center gap-3 p-4 rounded-xl border transition-all cursor-pointer ${recomendaMotoras.includes(c) ? 'bg-indigo-50/50 border-indigo-400' : 'bg-slate-50 dark:bg-slate-900 border-transparent'}`}>
                        <input type="checkbox" checked={recomendaMotoras.includes(c)} onChange={() => toggleItem(recomendaMotoras, setRecomendaMotoras, c)} className="w-5 h-5 rounded border-slate-300 text-indigo-600" />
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
                        <input type="checkbox" checked={recomendaResp.includes(c)} onChange={() => toggleItem(recomendaResp, setRecomendaResp, c)} className="w-5 h-5 rounded border-slate-300 text-cyan-600" />
                        <span className="text-sm font-bold text-slate-700 dark:text-slate-200">{c}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-6 pt-8 border-t border-slate-100 dark:border-slate-700">
                <h4 className="text-[10px] font-black text-amber-500 uppercase px-4 py-2 bg-amber-50 dark:bg-amber-900/30 rounded-lg w-fit">Metas Futuras</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="grid grid-cols-1 gap-2">
                    {METAS_MOTORAS.map(m => (
                      <label key={m} className={`flex items-center gap-3 p-3 rounded-xl border text-xs transition-all cursor-pointer ${metasMotoras.includes(m) ? 'bg-amber-50 border-amber-300' : 'bg-slate-50 dark:bg-slate-900 border-transparent'}`}>
                        <input type="checkbox" checked={metasMotoras.includes(m)} onChange={() => toggleItem(metasMotoras, setMetasMotoras, m)} className="w-4 h-4" />
                        <span className="font-medium text-slate-600 dark:text-slate-300">{m}</span>
                      </label>
                    ))}
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    {METAS_RESPIRATORIAS.map(m => (
                      <label key={m} className={`flex items-center gap-3 p-3 rounded-xl border text-xs transition-all cursor-pointer ${metasResp.includes(m) ? 'bg-amber-50 border-amber-300' : 'bg-slate-50 dark:bg-slate-900 border-transparent'}`}>
                        <input type="checkbox" checked={metasResp.includes(m)} onChange={() => toggleItem(metasResp, setMetasResp, m)} className="w-4 h-4" />
                        <span className="font-medium text-slate-600 dark:text-slate-300">{m}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>

              {errorMsg && <div className="mt-8 p-4 bg-rose-50 text-rose-600 rounded-xl font-bold text-center border border-rose-100 animate-wiggle">{errorMsg}</div>}

              <div className="flex items-center justify-end gap-6 mt-12 pt-8 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={onBack} className="px-10 py-4 text-slate-400 font-bold text-xs uppercase hover:bg-slate-100 rounded-2xl transition-all">Descartar</button>
                <button type="submit" disabled={isSubmitting || !selectedPatient || !turno} className="px-16 py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-bold text-xs uppercase tracking-[0.2em] shadow-xl flex items-center gap-4 active:scale-95 disabled:opacity-30 transition-all">
                  {isSubmitting ? <i className="fas fa-circle-notch fa-spin"></i> : <i className="fas fa-cloud-upload-alt"></i>}
                  Finalizar e Gerar SBAR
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
