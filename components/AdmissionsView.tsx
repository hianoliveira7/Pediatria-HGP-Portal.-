
import React, { useState, useMemo, useEffect } from 'react';
import { saveAdmission, fetchAdmissions, updateAdmission } from '../services/api';

interface Props {
  onBack: () => void;
  userRole?: 'admin' | 'user' | 'guest';
}

const AdmissionsView: React.FC<Props> = ({ onBack, userRole }) => {
  const [activeTab, setActiveTab] = useState<'form' | 'search'>('form');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  
  const [searchQuery, setSearchQuery] = useState('');
  const [admissionsList, setAdmissionsList] = useState<any[]>([]);
  const [isLoadingList, setIsLoadingList] = useState(false);
  const [viewingPatient, setViewingPatient] = useState<any | null>(null);

  // Form States
  const [patientName, setPatientName] = useState('');
  const [posto, setPosto] = useState('');
  const [leito, setLeito] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [height, setHeight] = useState('');
  const [gender, setGender] = useState('');
  const [fssScore, setFssScore] = useState('');
  const [mrcScore, setMrcScore] = useState('');
  const [isVM, setIsVM] = useState<boolean | null>(null);
  const [modoVentilatorio, setModoVentilatorio] = useState('PCV');
  const [dataIntubacao, setDataIntubacao] = useState('');
  const [rimaLabial, setRimaLabial] = useState('');
  const [tubeSize, setTubeSize] = useState('');
  const [hasCuff, setHasCuff] = useState(false);
  const [outroDispositivo, setOutroDispositivo] = useState('');
  const [diagnostico, setDiagnostico] = useState('');
  const [comorbidades, setComorbidades] = useState('');

  const ageInfo = useMemo(() => {
    if (!birthDate) return null;
    const birth = new Date(birthDate);
    const today = new Date();
    let years = today.getFullYear() - birth.getFullYear();
    let months = today.getMonth() - birth.getMonth();
    if (months < 0 || (months === 0 && today.getDate() < birth.getDate())) {
      years--;
      months += 12;
    }
    const totalMonths = years * 12 + months;
    return { years, months, totalMonths, display: years >= 1 ? `${years}a ${months}m` : `${totalMonths} meses` };
  }, [birthDate]);

  const calculationResults = useMemo(() => {
    if (!ageInfo) return null;
    const { years, totalMonths } = ageInfo;
    let predictedW = 0;
    if (totalMonths < 12) predictedW = (totalMonths + 9) / 2;
    else if (years >= 1 && years <= 5) predictedW = (years * 2) + 8;
    else if (years > 5 && years <= 14) predictedW = (years * 3) + 7;
    else predictedW = (years * 7 - 5) / 2;

    return {
      idealWeight: parseFloat(predictedW.toFixed(1)),
      ml6: Math.round(predictedW * 6),
      ml7: Math.round(predictedW * 7),
      ml8: Math.round(predictedW * 8)
    };
  }, [ageInfo]);

  useEffect(() => {
    if (activeTab === 'search' && userRole !== 'guest') loadAdmissions();
  }, [activeTab, searchQuery]);

  const loadAdmissions = async () => {
    setIsLoadingList(true);
    try {
      const data = await fetchAdmissions(searchQuery);
      setAdmissionsList(data || []);
    } catch (err) { console.error(err); }
    finally { setIsLoadingList(false); }
  };

  const resetForm = () => {
    setEditingId(null);
    setPatientName(''); setPosto(''); setLeito(''); setBirthDate(''); setHeight(''); setGender('');
    setFssScore(''); setMrcScore(''); setIsVM(null); setModoVentilatorio('PCV');
    setDataIntubacao(''); setRimaLabial(''); setTubeSize(''); setHasCuff(false);
    setOutroDispositivo(''); setDiagnostico(''); setComorbidades(''); setErrorMsg(null);
  };

  const handleEditFromModal = (p: any) => {
    setViewingPatient(null);
    setEditingId(p.id);
    setPatientName(p.patient_name);
    setPosto(p.posto); setLeito(p.leito); setBirthDate(p.birth_date || '');
    setHeight(String(p.height_cm || '')); setGender(p.gender);
    setFssScore(String(p.fss_score || '')); setMrcScore(String(p.mrc_score || ''));
    setIsVM(p.is_vm);
    if (p.is_vm) {
      setModoVentilatorio(p.modo_ventilatorio || 'PCV');
      setDataIntubacao(p.data_intubacao || '');
      setRimaLabial(String(p.rima_labial || ''));
      setTubeSize(String(p.tube_size || ''));
      setHasCuff(p.has_cuff || false);
    } else {
      setOutroDispositivo(p.other_device || '');
    }
    setDiagnostico(p.diagnostico || '');
    setComorbidades(p.comorbidades || '');
    setActiveTab('form');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (userRole === 'guest') return;
    setIsSubmitting(true);
    const payload = {
      patient_name: patientName,
      posto, leito, birth_date: birthDate,
      age: ageInfo?.display || '0',
      height_cm: parseFloat(height),
      weight_kg: calculationResults?.idealWeight || 0,
      gender, fss_score: parseInt(fssScore), mrc_score: parseInt(mrcScore),
      is_vm: isVM,
      modo_ventilatorio: isVM ? modoVentilatorio : null,
      data_intubacao: isVM ? dataIntubacao : null,
      rima_labial: isVM ? parseFloat(rimaLabial) : null,
      tube_size: isVM ? parseFloat(tubeSize) : null,
      has_cuff: isVM ? hasCuff : null,
      other_device: isVM ? null : (outroDispositivo || 'Ar Ambiente'),
      diagnostico, comorbidades,
      peso_ideal_estimado: calculationResults?.idealWeight || null,
      vc_ideal_6ml: calculationResults?.ml6 || null,
      vc_ideal_7ml: calculationResults?.ml7 || null,
      vc_ideal_8ml: calculationResults?.ml8 || null,
      ...(editingId ? {} : { created_at: new Date().toISOString() })
    };

    try {
      if (editingId) await updateAdmission(editingId, payload);
      else await saveAdmission(payload);
      setSuccess(true);
      setTimeout(() => { setSuccess(false); resetForm(); onBack(); }, 1500);
    } catch (err: any) { setErrorMsg("Erro ao salvar."); setIsSubmitting(false); }
  };

  return (
    <div className="flex flex-col h-full animate-fadeIn font-sans">
      {/* HEADER DE ABAS - VISUAL PREMIUM */}
      <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4 px-2 no-print">
        <div className="flex items-center gap-4">
          <button onClick={onBack} className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 hover:text-indigo-600 transition-all shadow-sm">
            <i className="fas fa-arrow-left"></i>
          </button>
          <div>
            <h2 className="text-3xl font-display font-bold text-slate-800 dark:text-white leading-none">
              {activeTab === 'form' ? (editingId ? 'Editar Ficha' : 'Nova Admissão') : 'Buscar Paciente'}
            </h2>
            <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest mt-2">UTI Pediátrica HGP</p>
          </div>
        </div>

        <div className="flex bg-slate-200 dark:bg-slate-800 p-1.5 rounded-2xl shadow-inner">
          <button onClick={() => { setActiveTab('form'); if(!editingId) resetForm(); }} className={`flex-1 md:w-40 py-2.5 rounded-xl text-xs font-bold uppercase transition-all flex items-center justify-center gap-2 ${activeTab === 'form' ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-white shadow-sm' : 'text-slate-500'}`}>
            <i className="fas fa-user-plus"></i> Ficha
          </button>
          {userRole !== 'guest' && (
            <button onClick={() => setActiveTab('search')} className={`flex-1 md:w-40 py-2.5 rounded-xl text-xs font-bold uppercase transition-all flex items-center justify-center gap-2 ${activeTab === 'search' ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-white shadow-sm' : 'text-slate-500'}`}>
              <i className="fas fa-search"></i> Buscar
            </button>
          )}
        </div>
      </div>

      {activeTab === 'form' ? (
        <form onSubmit={handleSubmit} className="space-y-8 pb-24 max-w-5xl mx-auto w-full">
          {/* IDENTIFICAÇÃO */}
          <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-8 border border-slate-200 dark:border-slate-700 shadow-sm">
            <div className="flex items-center gap-3 mb-8">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-900/20 text-indigo-50 flex items-center justify-center"><i className="fas fa-baby"></i></div>
              <h3 className="font-display font-bold text-xl text-slate-700 dark:text-slate-100">Dados da Criança</h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="lg:col-span-2 space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Nome Completo</label>
                <input required value={patientName} onChange={e => setPatientName(e.target.value)} type="text" className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 outline-none dark:text-white font-medium" />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Posto</label>
                <select required value={posto} onChange={e => setPosto(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 outline-none dark:text-white">
                  <option value="">Selecione...</option>
                  <option value="A">Posto A</option>
                  <option value="B">Posto B</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Leito</label>
                <input required value={leito} onChange={e => setLeito(e.target.value)} type="text" className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 outline-none dark:text-white" />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-indigo-500 uppercase ml-1">Data de Nascimento</label>
                <input required value={birthDate} onChange={e => setBirthDate(e.target.value)} type="date" className="w-full px-4 py-3 rounded-xl bg-indigo-50/50 dark:bg-slate-900 border border-indigo-200 outline-none dark:text-white" />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Altura Real (cm)</label>
                <input required type="number" step="0.1" value={height} onChange={e => setHeight(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 outline-none dark:text-white" />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Gênero</label>
                <select required value={gender} onChange={e => setGender(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 outline-none dark:text-white">
                  <option value="">Selecione...</option>
                  <option value="M">Masculino</option>
                  <option value="F">Feminino</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase ml-1">Idade Calculada</label>
                <div className="w-full px-4 py-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 font-bold border border-slate-200">
                  {ageInfo?.display || '--'}
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-8 border border-slate-200 dark:border-slate-700 shadow-sm">
            <div className="flex items-center gap-3 mb-8">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 text-emerald-500 flex items-center justify-center"><i className="fas fa-walking"></i></div>
              <h3 className="font-display font-bold text-xl text-slate-700 dark:text-slate-100">Avaliação Funcional</h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-3">
                <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Pediatric Functional Status Scale (FSS)</label>
                <select required value={fssScore} onChange={e => setFssScore(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 outline-none dark:text-white font-medium">
                  <option value="">Selecione a pontuação total (6-30)...</option>
                  <option value="6">6 - Funcionalidade Normal</option>
                  {Array.from({ length: 24 }, (_, i) => i + 7).map(val => (
                    <option key={val} value={val}>{val} pontos</option>
                  ))}
                  <option value="30">30 - Disfunção Muito Grave</option>
                </select>
              </div>
              <div className="space-y-3">
                <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Força Muscular (MRC Score)</label>
                <select required value={mrcScore} onChange={e => setMrcScore(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 outline-none dark:text-white font-medium">
                  <option value="">Pontuação Global (0-60)...</option>
                  {Array.from({ length: 13 }, (_, i) => i * 5).map(val => <option key={val} value={val}>{val} pts</option>)}
                  <option value="60">60 pts (Força Normal)</option>
                </select>
              </div>
            </div>
          </div>

          {/* RODAPÉ DO FORMULÁRIO */}
          <div className="flex items-center justify-end gap-4">
            <button type="button" onClick={onBack} className="px-8 py-4 rounded-2xl font-bold text-slate-500 hover:bg-slate-100 transition-all uppercase text-xs">Descartar</button>
            <button type="submit" disabled={isSubmitting || isVM === null} className="px-12 py-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-bold shadow-xl flex items-center gap-3 disabled:opacity-30 uppercase text-xs">
              {isSubmitting ? <i className="fas fa-circle-notch fa-spin"></i> : <i className="fas fa-save"></i>} {editingId ? 'Salvar Alterações' : 'Concluir Admissão'}
            </button>
          </div>
        </form>
      ) : (
        /* BUSCA PREMIUM - CARDS RESTAURADOS */
        <div className="space-y-6 pb-24 animate-fadeIn">
            <div className="bg-white dark:bg-slate-800 p-8 rounded-[2.5rem] border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col md:flex-row gap-6 items-center">
                <div className="relative flex-1 w-full">
                    <i className="fas fa-search absolute left-6 top-1/2 -translate-y-1/2 text-slate-400"></i>
                    <input type="text" value={searchQuery} onChange={e => setSearchQuery(e.target.value)} placeholder="Pesquisar por nome do paciente..." className="w-full pl-14 pr-8 py-5 bg-slate-50 dark:bg-slate-900 border-none rounded-[1.5rem] text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500 transition-all" />
                </div>
                <button onClick={loadAdmissions} className="w-full md:w-auto px-10 py-5 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-[1.5rem] font-black text-[11px] uppercase tracking-[0.2em] hover:bg-indigo-100 transition-all flex items-center justify-center gap-3">
                    <i className="fas fa-sync-alt"></i> Atualizar
                </button>
            </div>

            {isLoadingList ? (
                <div className="py-32 text-center text-slate-400">
                    <i className="fas fa-circle-notch fa-spin text-5xl mb-6 text-indigo-500/50"></i>
                    <p className="font-black uppercase text-xs tracking-[0.3em]">Sincronizando registros...</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 gap-4">
                    {admissionsList.map(p => (
                        <div key={p.id} onClick={() => setViewingPatient(p)} className="bg-white dark:bg-slate-800 p-6 rounded-[2rem] border border-slate-100 dark:border-slate-700 shadow-sm hover:shadow-xl hover:border-indigo-200 dark:hover:border-indigo-900 transition-all group cursor-pointer flex flex-col md:flex-row md:items-center justify-between gap-6">
                            <div className="flex items-center gap-5">
                                <div className="w-14 h-14 rounded-2xl bg-indigo-50 dark:bg-indigo-900/40 flex items-center justify-center text-indigo-500 transition-transform group-hover:scale-110">
                                    <i className="fas fa-user-circle text-2xl"></i>
                                </div>
                                <div>
                                    <h4 className="text-xl font-display font-bold text-slate-800 dark:text-white leading-none">{p.patient_name}</h4>
                                    <div className="flex flex-wrap gap-3 mt-2">
                                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest bg-slate-50 dark:bg-slate-900 px-2.5 py-1 rounded-lg">Posto {p.posto} • Leito {p.leito}</span>
                                        <span className="text-[10px] font-black text-indigo-500 uppercase tracking-widest bg-indigo-50 dark:bg-indigo-900/30 px-2.5 py-1 rounded-lg">{p.age}</span>
                                        <span className={`text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-lg ${p.is_vm ? 'bg-cyan-50 dark:bg-cyan-900/30 text-cyan-600' : 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600'}`}>
                                            {p.is_vm ? 'Em Ventilação' : 'Resp. Espontânea'}
                                        </span>
                                    </div>
                                </div>
                            </div>
                            <div className="flex items-center gap-4">
                                <div className="text-right hidden md:block">
                                    <p className="text-[9px] font-black text-slate-300 uppercase tracking-widest mb-0.5">Data de Admissão</p>
                                    <p className="text-xs font-bold text-slate-500">{new Date(p.created_at).toLocaleDateString('pt-BR')}</p>
                                </div>
                                <div className="w-12 h-12 rounded-full bg-slate-50 dark:bg-slate-700 text-slate-400 group-hover:bg-indigo-600 group-hover:text-white flex items-center justify-center transition-all shadow-sm">
                                    <i className="fas fa-eye"></i>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
      )}

      {/* POP-UP DE PRONTUÁRIO - FIEL À IMAGEM DO USUÁRIO & ANTI-CORTE NO TOPO */}
      {viewingPatient && (
        <div className="fixed inset-0 z-[200] overflow-y-auto flex items-start justify-center p-4 md:p-10">
          {/* Overlay com Desfoque */}
          <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-md animate-fadeIn" onClick={() => setViewingPatient(null)}></div>
          
          {/* Modal Principal - Cores da Captura de Tela */}
          <div className="relative bg-[#1a2233] border border-slate-700 w-full max-w-4xl rounded-[2.5rem] shadow-2xl animate-slideUp overflow-hidden flex flex-col my-auto">
            
            {/* Header do Pop-up (Nome e Ícone) */}
            <div className="p-8 border-b border-slate-700/50 flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-indigo-600 flex items-center justify-center text-white text-2xl shadow-lg">
                  <i className="fas fa-user-circle"></i>
                </div>
                <div>
                  <h3 className="text-3xl font-display font-bold text-white leading-tight">{viewingPatient.patient_name}</h3>
                  <p className="text-[10px] font-black text-indigo-400 uppercase tracking-[0.2em]">Detalhes da Admissão</p>
                </div>
              </div>
              <button onClick={() => setViewingPatient(null)} className="w-10 h-10 rounded-full bg-slate-800 text-slate-400 hover:text-white transition-colors flex items-center justify-center">
                <i className="fas fa-times"></i>
              </button>
            </div>

            {/* Grid de Informações Topo (Leito, Idade, Estatura, Peso) */}
            <div className="px-8 py-6 grid grid-cols-2 md:grid-cols-4 gap-4">
               {[
                 { label: 'Leito', val: `Posto ${viewingPatient.posto} - ${viewingPatient.leito}` },
                 { label: 'Idade', val: viewingPatient.age },
                 { label: 'Estatura', val: `${viewingPatient.height_cm} cm` },
                 { label: 'Peso', val: `${viewingPatient.weight_kg} kg` }
               ].map((item, i) => (
                 <div key={i} className="bg-slate-800/40 p-5 rounded-2xl border border-slate-700/50">
                   <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1">{item.label}</p>
                   <p className="text-lg font-bold text-white">{item.val}</p>
                 </div>
               ))}
            </div>

            {/* Seções Clínicas com Barras Neon */}
            <div className="px-8 pb-8 space-y-8">
              
              {/* Respiratório */}
              <div className="space-y-4">
                <h4 className="text-[11px] font-black text-cyan-400 uppercase tracking-[0.2em] flex items-center gap-2">
                  <i className="fas fa-lungs"></i> Avaliação Respiratória
                </h4>
                <div className="p-6 bg-slate-800/20 border border-slate-700/50 rounded-3xl flex flex-col md:flex-row gap-6 items-center">
                  <div className="flex-1 space-y-4">
                    <div className="inline-block px-3 py-1 bg-cyan-500/20 text-cyan-400 text-[10px] font-black rounded-lg uppercase">
                      {viewingPatient.is_vm ? 'Ventilação Mecânica' : (viewingPatient.other_device || 'Ar Ambiente')}
                    </div>
                    {viewingPatient.is_vm ? (
                       <div className="space-y-1">
                          <p className="text-xl font-bold text-white">Modo: {viewingPatient.modo_ventilatorio} | Rima: {viewingPatient.rima_labial}cm</p>
                          <p className="text-xs text-slate-500 font-medium italic">Intubado em: {new Date(viewingPatient.data_intubacao).toLocaleDateString('pt-BR')}</p>
                       </div>
                    ) : <p className="text-lg font-bold text-white">Respiração Espontânea</p>}
                  </div>
                  
                  <div className="w-full md:w-64 bg-slate-800/60 p-4 rounded-2xl border border-slate-700">
                    <p className="text-[9px] font-black text-slate-500 text-center uppercase mb-3">VC Ideal (Predito)</p>
                    <div className="flex justify-between text-xs font-black">
                       <span className="text-cyan-400">{viewingPatient.vc_ideal_6ml}<span className="text-[8px] opacity-40 ml-0.5">mL(6)</span></span>
                       <span className="text-cyan-400">{viewingPatient.vc_ideal_7ml}<span className="text-[8px] opacity-40 ml-0.5">mL(7)</span></span>
                       <span className="text-cyan-400">{viewingPatient.vc_ideal_8ml}<span className="text-[8px] opacity-40 ml-0.5">mL(8)</span></span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Mobilidade e Força (Duas Colunas) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-4">
                   <h4 className="text-[11px] font-black text-emerald-400 uppercase tracking-[0.2em] flex items-center gap-2">
                     <i className="fas fa-walking"></i> Mobilidade
                   </h4>
                   <div className="p-6 bg-slate-800/20 border border-slate-700/50 rounded-3xl">
                      <div className="flex justify-between items-end mb-2">
                        <span className="text-[10px] font-bold text-slate-500 uppercase">ICU Mobility Scale</span>
                        <span className="text-xl font-black text-emerald-400">{viewingPatient.fss_score || 0}/10</span>
                      </div>
                      <div className="h-2 w-full bg-slate-700 rounded-full overflow-hidden shadow-inner">
                        <div className="h-full bg-emerald-400 shadow-[0_0_10px_#10b981]" style={{width: `${(viewingPatient.fss_score / 10) * 100}%`}}></div>
                      </div>
                   </div>
                </div>

                <div className="space-y-4">
                   <h4 className="text-[11px] font-black text-purple-400 uppercase tracking-[0.2em] flex items-center gap-2">
                     <i className="fas fa-dumbbell"></i> Força Muscular
                   </h4>
                   <div className="p-6 bg-slate-800/20 border border-slate-700/50 rounded-3xl">
                      <div className="flex justify-between items-end mb-2">
                        <span className="text-[10px] font-bold text-slate-500 uppercase">MRC Score</span>
                        <span className="text-xl font-black text-purple-400">{viewingPatient.mrc_score || 0}/60</span>
                      </div>
                      <div className="h-2 w-full bg-slate-700 rounded-full overflow-hidden shadow-inner">
                        <div className="h-full bg-purple-500 shadow-[0_0_10px_#a855f7]" style={{width: `${(viewingPatient.mrc_score / 60) * 100}%`}}></div>
                      </div>
                   </div>
                </div>
              </div>

              {/* História Pregressa */}
              <div className="space-y-4">
                <h4 className="text-[11px] font-black text-amber-500 uppercase tracking-[0.2em] flex items-center gap-2">
                  <i className="fas fa-history"></i> História Pregressa
                </h4>
                <div className="p-6 bg-slate-800/20 border border-amber-500/20 rounded-3xl">
                   <p className="text-[9px] font-black text-amber-500 uppercase mb-2">Diagnóstico Principal</p>
                   <p className="text-lg font-bold text-white uppercase">{viewingPatient.diagnostico || 'Não informado'}</p>
                </div>
              </div>
            </div>

            {/* RODAPÉ DO POP-UP - ESTILO FIEL À CAPTURA */}
            <div className="p-8 bg-slate-900/50 border-t border-slate-700/50 flex flex-col md:flex-row justify-between items-center gap-6">
              <div className="text-left">
                <p className="text-[9px] font-black text-slate-600 uppercase tracking-widest">Registrado em:</p>
                <p className="text-xs font-bold text-slate-400">{new Date(viewingPatient.created_at).toLocaleString('pt-BR')}</p>
              </div>
              <div className="flex gap-4 w-full md:w-auto">
                <button onClick={() => handleEditFromModal(viewingPatient)} className="flex-1 md:flex-none px-10 py-4 bg-amber-100 hover:bg-amber-200 text-amber-900 rounded-2xl font-black text-xs uppercase tracking-widest transition-all shadow-lg flex items-center justify-center gap-3">
                  <i className="fas fa-user-edit"></i> Editar Dados
                </button>
                <button onClick={() => setViewingPatient(null)} className="flex-1 md:flex-none px-10 py-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-black text-xs uppercase tracking-widest transition-all shadow-lg flex items-center justify-center gap-3">
                  Fechar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdmissionsView;
