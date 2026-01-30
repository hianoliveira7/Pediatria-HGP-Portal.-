
import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { saveAdmission, fetchAdmissions, updateAdmission } from '../services/api';

interface Props {
  onBack: () => void;
  userRole?: 'admin' | 'user' | 'guest';
  url?: string;
}

const HEIGHT_TO_WEIGHT_DATA = [
  { h: 45, w: 2.5 }, { h: 50, w: 3.4 }, { h: 55, w: 4.5 }, { h: 60, w: 5.5 },
  { h: 65, w: 7.0 }, { h: 70, w: 8.5 }, { h: 75, w: 9.5 }, { h: 80, w: 10.5 },
  { h: 85, w: 12.0 }, { h: 90, w: 13.0 }, { h: 95, w: 14.5 }, { h: 100, w: 16.0 },
  { h: 105, w: 17.5 }, { h: 110, w: 19.0 }, { h: 115, w: 21.0 }, { h: 120, w: 23.5 },
  { h: 125, w: 26.0 }, { h: 130, w: 29.0 }, { h: 135, w: 32.5 }, { h: 140, w: 36.5 },
  { h: 145, w: 41.0 }, { h: 150, w: 45.0 }, { h: 155, w: 50.0 }, { h: 160, w: 55.0 }
];

const getIdealWeight = (heightCm: number): number | null => {
  if (!heightCm || heightCm < 45 || heightCm > 180) return null;
  const sorted = [...HEIGHT_TO_WEIGHT_DATA].sort((a, b) => a.h - b.h);
  let lower = sorted[0];
  let upper = sorted[sorted.length - 1];
  for (let i = 0; i < sorted.length - 1; i++) {
    if (heightCm >= sorted[i].h && heightCm <= sorted[i + 1].h) {
      lower = sorted[i];
      upper = sorted[i + 1];
      break;
    }
  }
  if (lower.h === upper.h) return lower.w;
  const weight = lower.w + (heightCm - lower.h) * (upper.w - lower.w) / (upper.h - lower.h);
  return parseFloat(weight.toFixed(1));
};

const AdmissionsView: React.FC<Props> = ({ onBack, userRole }) => {
  const [activeTab, setActiveTab] = useState<'form' | 'search'>(userRole === 'guest' ? 'form' : 'form');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  
  // Pesquisa
  const [searchQuery, setSearchQuery] = useState('');
  const [admissionsList, setAdmissionsList] = useState<any[]>([]);
  const [isLoadingList, setIsLoadingList] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState<any | null>(null);

  // Form States
  const [patientName, setPatientName] = useState('');
  const [posto, setPosto] = useState('');
  const [leito, setLeito] = useState('');
  const [age, setAge] = useState('');
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');
  const [gender, setGender] = useState('');
  const [imsScore, setImsScore] = useState('');
  const [mrcScore, setMrcScore] = useState('');
  const [isVM, setIsVM] = useState<boolean | null>(null);
  const [modoVentilatorio, setModoVentilatorio] = useState('');
  const [dataIntubacao, setDataIntubacao] = useState('');
  const [rimaLabial, setRimaLabial] = useState('');
  const [hasOtherDevice, setHasOtherDevice] = useState<boolean | null>(null);
  const [outroDispositivo, setOutroDispositivo] = useState('');
  const [diagnostico, setDiagnostico] = useState('');
  const [comorbidades, setComorbidades] = useState('');

  const calculationResults = useMemo(() => {
    const h = parseFloat(height);
    const idealW = getIdealWeight(h);
    if (!idealW) return null;
    return {
      idealWeight: idealW,
      ml6: Math.round(idealW * 6),
      ml7: Math.round(idealW * 7),
      ml8: Math.round(idealW * 8)
    };
  }, [height]);

  useEffect(() => {
    // Resetar leito quando mudar o posto, exceto se estiver editando e o posto for o mesmo do original (handled by setting state manually)
    // Para simplificar: Se o usuário mudar o posto manualmente, reseta o leito.
    if (!editingId) {
        setLeito('');
    }
  }, [posto]);

  useEffect(() => {
    if (userRole === 'guest') {
      setActiveTab('form');
      return;
    }

    if (activeTab === 'search') {
      loadAdmissions();
    }
  }, [activeTab, searchQuery, userRole]);

  const loadAdmissions = async () => {
    if (userRole === 'guest') return;
    setIsLoadingList(true);
    try {
      const data = await fetchAdmissions(searchQuery);
      setAdmissionsList(data || []);
    } catch (err) {
      console.error("Erro ao buscar admissões:", err);
    } finally {
      setIsLoadingList(false);
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setPatientName('');
    setPosto('');
    setLeito('');
    setAge('');
    setHeight('');
    setWeight('');
    setGender('');
    setImsScore('');
    setMrcScore('');
    setIsVM(null);
    setModoVentilatorio('');
    setDataIntubacao('');
    setRimaLabial('');
    setHasOtherDevice(null);
    setOutroDispositivo('');
    setDiagnostico('');
    setComorbidades('');
    setErrorMsg(null);
  };

  const handleEditPatient = (patient: any) => {
      setEditingId(patient.id);
      setPatientName(patient.patient_name);
      setPosto(patient.posto);
      setLeito(patient.leito);
      setAge(patient.age);
      setHeight(String(patient.height_cm));
      setWeight(String(patient.weight_kg));
      setGender(patient.gender);
      setImsScore(String(patient.ims_score || ''));
      setMrcScore(String(patient.mrc_score || ''));
      setIsVM(patient.is_vm);
      
      if (patient.is_vm) {
          setModoVentilatorio(patient.modo_ventilatorio || '');
          setDataIntubacao(patient.data_intubacao || '');
          setRimaLabial(String(patient.rima_labial || ''));
          setHasOtherDevice(null);
      } else {
          setModoVentilatorio('');
          setDataIntubacao('');
          setRimaLabial('');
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
      
      setSelectedPatient(null);
      setActiveTab('form');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (userRole === 'guest') return;
    setIsSubmitting(true);
    setErrorMsg(null);

    const admissionPayload = {
      patient_name: patientName,
      posto,
      leito,
      age,
      height_cm: parseFloat(height),
      weight_kg: parseFloat(weight),
      gender,
      ims_score: parseInt(imsScore),
      mrc_score: parseInt(mrcScore),
      is_vm: isVM,
      modo_ventilatorio: isVM ? modoVentilatorio : null,
      data_intubacao: isVM ? dataIntubacao : null,
      rima_labial: isVM ? parseFloat(rimaLabial) : null,
      other_device: (!isVM && hasOtherDevice) ? outroDispositivo : (isVM ? null : 'Ar Ambiente'),
      diagnostico,
      comorbidades,
      peso_ideal_estimado: calculationResults?.idealWeight || null,
      vc_ideal_6ml: calculationResults?.ml6 || null,
      vc_ideal_7ml: calculationResults?.ml7 || null,
      vc_ideal_8ml: calculationResults?.ml8 || null,
      // Se editando, não atualiza created_at
      ...(editingId ? {} : { created_at: new Date().toISOString() })
    };

    try {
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
      setErrorMsg("Falha ao salvar no banco de dados. Tente novamente.");
      setIsSubmitting(false);
    }
  };

  if (success) {
    return (
      <div className="flex flex-col items-center justify-center h-full py-20 animate-fadeIn">
        <div className="w-24 h-24 bg-emerald-100 dark:bg-emerald-900/30 rounded-full flex items-center justify-center text-emerald-500 text-4xl mb-6 shadow-lg shadow-emerald-200 dark:shadow-none">
          <i className="fas fa-check"></i>
        </div>
        <h2 className="text-3xl font-display font-bold text-slate-800 dark:text-white mb-2">{editingId ? 'Dados Atualizados!' : 'Admissão Concluída!'}</h2>
        <p className="text-slate-500 dark:text-slate-400 font-medium">Registro salvo com sucesso no banco de dados.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full animate-fadeIn">
      {/* Modal de Detalhes do Paciente - Usando Portal para evitar cortes e bugs de overlay */}
      {selectedPatient && userRole !== 'guest' && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6">
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md transition-opacity" onClick={() => setSelectedPatient(null)}></div>
          <div className="relative bg-white dark:bg-slate-800 w-full max-w-2xl max-h-[85vh] flex flex-col rounded-[2.5rem] shadow-2xl animate-fadeIn border border-white/20 overflow-hidden z-10">
            {/* Header Modal - Fixo */}
            <div className="shrink-0 bg-white dark:bg-slate-800 px-8 py-6 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-lg">
                  <i className="fas fa-user-injured text-xl"></i>
                </div>
                <div>
                  <h3 className="text-xl font-display font-bold text-slate-800 dark:text-white leading-tight">{selectedPatient.patient_name}</h3>
                  <p className="text-[10px] font-black uppercase text-indigo-500 tracking-widest mt-1">Detalhes da Admissão</p>
                </div>
              </div>
              <button onClick={() => setSelectedPatient(null)} className="w-10 h-10 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 flex items-center justify-center transition-all">
                <i className="fas fa-times"></i>
              </button>
            </div>

            {/* Conteúdo com Scroll */}
            <div className="flex-1 overflow-y-auto p-8 space-y-8 bg-white dark:bg-slate-800">
              {/* Seção 1: Identificação */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700">
                  <p className="text-[9px] font-bold text-slate-400 uppercase mb-1">Leito</p>
                  <p className="font-display font-bold text-slate-800 dark:text-white">Posto {selectedPatient.posto} - {selectedPatient.leito}</p>
                </div>
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700">
                  <p className="text-[9px] font-bold text-slate-400 uppercase mb-1">Idade</p>
                  <p className="font-display font-bold text-slate-800 dark:text-white">{selectedPatient.age}</p>
                </div>
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700">
                  <p className="text-[9px] font-bold text-slate-400 uppercase mb-1">Estatura</p>
                  <p className="font-display font-bold text-slate-800 dark:text-white">{selectedPatient.height_cm} cm</p>
                </div>
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700">
                  <p className="text-[9px] font-bold text-slate-400 uppercase mb-1">Peso</p>
                  <p className="font-display font-bold text-slate-800 dark:text-white">{selectedPatient.weight_kg} kg</p>
                </div>
              </div>

              {/* Seção 2: Respiratório */}
              <div className="space-y-4">
                <h4 className="text-xs font-black text-slate-400 uppercase tracking-[0.2em] flex items-center gap-2">
                  <i className="fas fa-lungs text-cyan-500"></i> Avaliação Respiratória
                </h4>
                <div className="p-6 rounded-3xl bg-cyan-50/30 dark:bg-cyan-900/10 border border-cyan-100 dark:border-cyan-800/50">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md ${selectedPatient.is_vm ? 'bg-cyan-100 text-cyan-600' : 'bg-emerald-100 text-emerald-600'}`}>
                        {selectedPatient.is_vm ? 'Ventilação Mecânica' : 'Respiração Espontânea'}
                      </span>
                      <p className="mt-3 text-slate-600 dark:text-slate-300 font-medium">
                        {selectedPatient.is_vm 
                          ? `Modo: ${selectedPatient.modo_ventilatorio} | Rima: ${selectedPatient.rima_labial}cm` 
                          : `Suporte: ${selectedPatient.other_device}`}
                      </p>
                      {selectedPatient.data_intubacao && (
                        <p className="text-xs text-slate-400 mt-2">Intubado em: {new Date(selectedPatient.data_intubacao).toLocaleDateString('pt-BR')}</p>
                      )}
                    </div>
                    {selectedPatient.peso_ideal_estimado && (
                      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-cyan-100 dark:border-cyan-800 flex flex-col justify-center text-center">
                        <p className="text-[9px] font-bold text-slate-400 uppercase mb-1">VC Ideal (Predito)</p>
                        <div className="flex justify-around items-baseline">
                          <div><span className="text-lg font-bold text-cyan-600">{selectedPatient.vc_ideal_6ml}</span><span className="text-[8px] ml-0.5">mL(6)</span></div>
                          <div className="h-4 w-px bg-slate-100 dark:bg-slate-800"></div>
                          <div><span className="text-lg font-bold text-cyan-600">{selectedPatient.vc_ideal_7ml}</span><span className="text-[8px] ml-0.5">mL(7)</span></div>
                          <div className="h-4 w-px bg-slate-100 dark:bg-slate-800"></div>
                          <div><span className="text-lg font-bold text-cyan-600">{selectedPatient.vc_ideal_8ml}</span><span className="text-[8px] ml-0.5">mL(8)</span></div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Seção 3: Mobilidade */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-4">
                  <h4 className="text-xs font-black text-slate-400 uppercase tracking-[0.2em] flex items-center gap-2">
                    <i className="fas fa-walking text-emerald-500"></i> Mobilidade
                  </h4>
                  <div className="p-4 rounded-3xl bg-emerald-50/30 dark:bg-emerald-900/10 border border-emerald-100 dark:border-emerald-800/50">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">ICU Mobility Scale</span>
                      <span className="text-xl font-display font-bold text-emerald-600">{selectedPatient.ims_score}/10</span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${selectedPatient.ims_score * 10}%` }}></div>
                    </div>
                  </div>
                </div>
                <div className="space-y-4">
                  <h4 className="text-xs font-black text-slate-400 uppercase tracking-[0.2em] flex items-center gap-2">
                    <i className="fas fa-dumbbell text-purple-500"></i> Força Muscular
                  </h4>
                  <div className="p-4 rounded-3xl bg-purple-50/30 dark:bg-purple-900/10 border border-purple-100 dark:border-purple-800/50">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">MRC Score</span>
                      <span className="text-xl font-display font-bold text-purple-600">{selectedPatient.mrc_score}/60</span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div className="h-full bg-purple-500 rounded-full" style={{ width: `${(selectedPatient.mrc_score / 60) * 100}%` }}></div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Seção 4: História */}
              <div className="space-y-6">
                <h4 className="text-xs font-black text-slate-400 uppercase tracking-[0.2em] flex items-center gap-2">
                  <i className="fas fa-history text-amber-500"></i> História Pregressa
                </h4>
                <div className="space-y-4">
                  <div className="p-5 rounded-3xl bg-amber-50/30 dark:bg-amber-900/10 border border-amber-100 dark:border-amber-800/50">
                    <p className="text-[10px] font-bold text-amber-600 uppercase mb-2">Diagnóstico Principal</p>
                    <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed font-medium">{selectedPatient.diagnostico}</p>
                  </div>
                  <div className="p-5 rounded-3xl bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700">
                    <p className="text-[10px] font-bold text-slate-400 uppercase mb-2">Comorbidades / Antecedentes</p>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed italic">{selectedPatient.comorbidades || 'Sem antecedentes relatados.'}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer Modal - Fixo */}
            <div className="shrink-0 p-6 bg-slate-50 dark:bg-slate-900/50 border-t border-slate-100 dark:border-slate-700 flex justify-between items-center">
              <span className="text-[10px] font-bold text-slate-400 uppercase">Registrado em: {new Date(selectedPatient.created_at).toLocaleString('pt-BR')}</span>
              <div className="flex gap-3">
                  <button onClick={() => handleEditPatient(selectedPatient)} className="px-6 py-3 bg-amber-100 text-amber-700 hover:bg-amber-200 rounded-2xl font-bold text-sm shadow-sm transition-all flex items-center gap-2">
                    <i className="fas fa-edit"></i> Editar Dados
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

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4 px-2">
        <div className="flex items-center gap-4">
          <button 
            type="button"
            onClick={onBack}
            className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:shadow-xl transition-all"
          >
            <i className="fas fa-arrow-left"></i>
          </button>
          <div>
            <h2 className="text-3xl font-display font-bold text-slate-800 dark:text-white leading-none">
              {editingId ? 'Editar Admissão' : 'Admissão de Paciente'}
            </h2>
            <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-2">
              {editingId ? 'Atualize os dados abaixo' : 'Gestão de Avaliações Iniciais'}
            </p>
          </div>
        </div>

        {/* Tabs de Alternância */}
        <div className="flex bg-slate-200 dark:bg-slate-800 p-1.5 rounded-2xl w-full md:w-auto self-start md:self-center">
          <button 
            onClick={() => { setActiveTab('form'); resetForm(); }}
            className={`flex-1 md:w-40 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${activeTab === 'form' ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-white shadow-sm' : 'text-slate-500'}`}
          >
            <i className="fas fa-plus-circle"></i> Novo Registro
          </button>
          
          {/* Aba de busca oculta para convidados */}
          {userRole !== 'guest' && (
            <button 
              onClick={() => setActiveTab('search')}
              className={`flex-1 md:w-40 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${activeTab === 'search' ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-white shadow-sm' : 'text-slate-500'}`}
            >
              <i className="fas fa-search"></i> Buscar Paciente
            </button>
          )}
        </div>
      </div>

      {activeTab === 'form' ? (
        userRole === 'guest' ? (
          <div className="flex flex-col items-center justify-center py-20 bg-white dark:bg-slate-800 rounded-[2.5rem] border border-slate-200 dark:border-slate-700 shadow-sm animate-fadeIn">
            <div className="w-20 h-20 bg-amber-50 dark:bg-amber-900/20 text-amber-500 rounded-full flex items-center justify-center text-3xl mb-6">
              <i className="fas fa-lock"></i>
            </div>
            <h3 className="text-xl font-display font-bold text-slate-800 dark:text-white mb-2">Acesso Restrito</h3>
            <p className="text-slate-500 dark:text-slate-400 font-medium text-center px-8">
              O registro de novas admissões é permitido apenas para usuários autenticados.<br/>
              Por favor, faça login com sua conta profissional para acessar esta ferramenta.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-8 pb-24">
            {/* CATEGORIA 1: IDENTIFICAÇÃO */}
            <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-8 border border-slate-200 dark:border-slate-700 shadow-sm">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-900/20 text-blue-500 flex items-center justify-center">
                  <i className="fas fa-id-card"></i>
                </div>
                <h3 className="font-display font-bold text-xl text-slate-700 dark:text-slate-100">Identificação do Paciente</h3>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <div className="lg:col-span-2 space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase ml-1">Nome Completo</label>
                  <input required value={patientName} onChange={e => setPatientName(e.target.value)} type="text" className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-indigo-500 outline-none dark:text-white font-medium" placeholder="Nome do pequeno herói" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase ml-1">Posto</label>
                  <select required value={posto} onChange={e => setPosto(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-indigo-500 outline-none dark:text-white font-medium">
                    <option value="">Selecione...</option>
                    <option value="A">Posto A</option>
                    <option value="B">Posto B</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase ml-1">Leito</label>
                  <select 
                    required 
                    value={leito} 
                    onChange={e => setLeito(e.target.value)} 
                    disabled={!posto}
                    className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-indigo-500 outline-none dark:text-white font-bold disabled:opacity-50"
                  >
                    <option value="">{posto ? 'Selecione...' : 'Selecione o Posto'}</option>
                    {posto === 'A' && Array.from({length: 10}, (_, i) => String(i + 1).padStart(2, '0')).map(n => (
                        <option key={n} value={n}>{n}</option>
                    ))}
                    {posto === 'B' && Array.from({length: 10}, (_, i) => String(i + 11).padStart(2, '0')).map(n => (
                        <option key={n} value={n}>{n}</option>
                    ))}
                  </select>
                </div>
                
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase ml-1">Idade</label>
                  <input required value={age} onChange={e => setAge(e.target.value)} type="text" className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-indigo-500 outline-none dark:text-white font-medium" placeholder="Ex: 5 anos" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-indigo-500 dark:text-indigo-400 uppercase ml-1">Altura (cm)</label>
                  <input required type="number" step="0.1" value={height} onChange={e => setHeight(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-indigo-50/50 dark:bg-slate-900 border border-indigo-200 dark:border-indigo-900 focus:ring-2 focus:ring-indigo-500 outline-none dark:text-white font-bold" placeholder="Ex: 110" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase ml-1">Peso Atual (kg)</label>
                  <input required type="number" step="0.01" value={weight} onChange={e => setWeight(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-indigo-500 outline-none dark:text-white font-bold" placeholder="Ex: 15.5" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase ml-1">Gênero</label>
                  <select required value={gender} onChange={e => setGender(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-indigo-500 outline-none dark:text-white font-medium">
                    <option value="">Selecione...</option>
                    <option value="M">Masculino</option>
                    <option value="F">Feminino</option>
                  </select>
                </div>
              </div>
            </div>

            {/* CATEGORIA 2: AVALIAÇÃO MOTORA */}
            <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-8 border border-slate-200 dark:border-slate-700 shadow-sm">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 text-emerald-500 flex items-center justify-center">
                  <i className="fas fa-walking"></i>
                </div>
                <h3 className="font-display font-bold text-xl text-slate-700 dark:text-slate-100">Avaliação Motora</h3>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-3">
                  <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase ml-1">Escala de Mobilidade IMS</label>
                  <select required value={imsScore} onChange={e => setImsScore(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-emerald-500 outline-none dark:text-white font-medium">
                    <option value="">Selecione o Grau (0-10)</option>
                    <option value="0">0 - Passivo no leito</option>
                    <option value="1">1 - Senta no leito, exercícios passivos</option>
                    <option value="2">2 - Ativo no leito</option>
                    <option value="3">3 - Senta à beira do leito</option>
                    <option value="4">4 - Transfere para a cadeira</option>
                    <option value="5">5 - Ortostase</option>
                    <option value="6">6 - Marcha estacionária</option>
                    <option value="7">7 - Marcha com auxílio</option>
                    <option value="8">8 - Marcha independente com 1 pessoa</option>
                    <option value="9">9 - Marcha independente</option>
                    <option value="10">10 - Marcha independente sem auxílio</option>
                  </select>
                  <p className="text-[10px] text-slate-400 italic">ICU Mobility Scale (IMS)</p>
                </div>
                
                <div className="space-y-3">
                  <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase ml-1">Força Muscular (MRC Score)</label>
                  <select required value={mrcScore} onChange={e => setMrcScore(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-emerald-500 outline-none dark:text-white font-medium">
                    <option value="">Selecione a pontuação total (0-60)</option>
                    {Array.from({ length: 13 }, (_, i) => i * 5).map(val => (
                       <option key={val} value={val}>{val} pontos</option>
                    ))}
                    <option value="60">60 pontos (Força Normal)</option>
                  </select>
                  <p className="text-[10px] text-slate-400 italic">Medical Research Council Score</p>
                </div>
              </div>
            </div>

            {/* CATEGORIA 3: AVALIAÇÃO RESPIRATÓRIA */}
            <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-8 border border-slate-200 dark:border-slate-700 shadow-sm">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-xl bg-cyan-50 dark:bg-cyan-900/20 text-cyan-500 flex items-center justify-center">
                  <i className="fas fa-lungs"></i>
                </div>
                <h3 className="font-display font-bold text-xl text-slate-700 dark:text-slate-100">Avaliação Respiratória</h3>
              </div>
              
              <div className="space-y-8">
                {/* Calculadora de VC Ideal */}
                <div className="p-6 bg-gradient-to-br from-indigo-50 to-blue-50 dark:from-indigo-900/20 dark:to-blue-900/20 rounded-3xl border border-indigo-100 dark:border-indigo-800 shadow-inner">
                   <div className="flex items-center justify-between mb-4">
                      <div className="flex flex-col">
                        <span className="text-xs font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-widest leading-none">Cálculo de Volume Protetor</span>
                        <span className="text-[9px] text-slate-400 font-bold mt-1 uppercase">Pelo Peso Predito p/ Estatura (50º Percentil)</span>
                      </div>
                      <div className="w-8 h-8 rounded-xl bg-white dark:bg-slate-800 flex items-center justify-center shadow-sm">
                        <i className="fas fa-calculator text-xs text-indigo-500"></i>
                      </div>
                   </div>
                   
                   {calculationResults ? (
                     <div className="space-y-4 animate-fadeIn">
                        <div className="flex items-center justify-between px-2">
                            <div className="flex flex-col">
                                <span className="text-[10px] font-bold text-slate-400 uppercase">Peso Predito Estimado</span>
                                <span className="text-xl font-display font-bold text-slate-800 dark:text-white">{calculationResults.idealWeight} <span className="text-xs text-indigo-500 uppercase">kg</span></span>
                            </div>
                        </div>
                        <div className="grid grid-cols-3 gap-4">
                            <div className="bg-white dark:bg-slate-900 p-3 rounded-2xl border border-indigo-50 dark:border-indigo-800 text-center">
                                <div className="text-[10px] font-bold text-slate-400 uppercase mb-1">6 mL/kg</div>
                                <div className="text-xl font-display font-bold text-indigo-600 dark:text-indigo-400">{calculationResults.ml6}<span className="text-[10px] ml-1">mL</span></div>
                            </div>
                            <div className="bg-white dark:bg-slate-900 p-3 rounded-2xl border border-indigo-50 dark:border-indigo-800 text-center ring-2 ring-indigo-500/20">
                                <div className="text-[10px] font-bold text-slate-400 uppercase mb-1">7 mL/kg</div>
                                <div className="text-xl font-display font-bold text-indigo-600 dark:text-indigo-400">{calculationResults.ml7}<span className="text-[10px] ml-1">mL</span></div>
                            </div>
                            <div className="bg-white dark:bg-slate-900 p-3 rounded-2xl border border-indigo-50 dark:border-indigo-800 text-center">
                                <div className="text-[10px] font-bold text-slate-400 uppercase mb-1">8 mL/kg</div>
                                <div className="text-xl font-display font-bold text-indigo-600 dark:text-indigo-400">{calculationResults.ml8}<span className="text-[10px] ml-1">mL</span></div>
                            </div>
                        </div>
                     </div>
                   ) : (
                     <div className="flex items-center gap-3 text-slate-400 py-2">
                        <i className="fas fa-ruler-vertical text-indigo-400"></i>
                        <p className="text-xs font-bold italic">Aguardando a Altura (cm) para definir o Peso Predito e VC Ideal.</p>
                     </div>
                   )}
                </div>

                <div className="space-y-4">
                  <label className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase block">Está em Ventilação Mecânica (Invasiva)?</label>
                  <div className="flex gap-4">
                    <button 
                      type="button"
                      onClick={() => { setIsVM(true); setHasOtherDevice(null); }}
                      className={`flex-1 py-4 rounded-2xl font-bold transition-all border-2 ${isVM === true ? 'bg-cyan-600 border-cyan-600 text-white shadow-lg' : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-400'}`}
                    >
                      SIM
                    </button>
                    <button 
                      type="button"
                      onClick={() => { setIsVM(false); setHasOtherDevice(null); }}
                      className={`flex-1 py-4 rounded-2xl font-bold transition-all border-2 ${isVM === false ? 'bg-slate-800 border-slate-800 text-white' : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-400'}`}
                    >
                      NÃO
                    </button>
                  </div>
                </div>

                {isVM === true && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6 p-6 bg-cyan-50/50 dark:bg-cyan-900/10 rounded-3xl border border-cyan-100 dark:border-cyan-800 animate-fadeIn">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-cyan-600 dark:text-cyan-400 uppercase ml-1">Modo Ventilatório</label>
                      <select required value={modoVentilatorio} onChange={e => setModoVentilatorio(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-white dark:bg-slate-900 border border-cyan-200 dark:border-cyan-800 outline-none dark:text-white font-bold">
                        <option value="">Selecione...</option>
                        <option value="PCV">PCV</option>
                        <option value="VCV">VCV</option>
                        <option value="PSV">PSV</option>
                        <option value="SIMV">SIMV</option>
                        <option value="PRVC">PRVC</option>
                        <option value="HFOV">HFOV</option>
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-cyan-600 dark:text-cyan-400 uppercase ml-1">Data de Intubação</label>
                      <input required value={dataIntubacao} onChange={e => setDataIntubacao(e.target.value)} type="date" className="w-full px-4 py-3 rounded-xl bg-white dark:bg-slate-900 border border-cyan-200 dark:border-cyan-800 outline-none dark:text-white font-medium" />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-cyan-600 dark:text-cyan-400 uppercase ml-1">Rima Labial (cm)</label>
                      <input required value={rimaLabial} onChange={e => setRimaLabial(e.target.value)} type="number" step="0.5" className="w-full px-4 py-3 rounded-xl bg-white dark:bg-slate-900 border border-cyan-200 dark:border-cyan-800 outline-none dark:text-white font-bold" placeholder="Ex: 12" />
                    </div>
                  </div>
                )}

                {isVM === false && (
                  <div className="space-y-6 animate-fadeIn">
                    <label className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase block">Está em outro dispositivo de oxigênio/suporte?</label>
                    <div className="flex gap-4">
                      <button 
                        type="button"
                        onClick={() => setHasOtherDevice(true)}
                        className={`flex-1 py-4 rounded-2xl font-bold transition-all border-2 ${hasOtherDevice === true ? 'bg-indigo-600 border-indigo-600 text-white shadow-md' : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-400'}`}
                      >
                        SIM
                      </button>
                      <button 
                        type="button"
                        onClick={() => { setHasOtherDevice(false); setOutroDispositivo(''); }}
                        className={`flex-1 py-4 rounded-2xl font-bold transition-all border-2 ${hasOtherDevice === false ? 'bg-emerald-600 border-emerald-600 text-white shadow-md' : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-400'}`}
                      >
                        NÃO (Ar Ambiente)
                      </button>
                    </div>

                    {hasOtherDevice === true && (
                      <div className="space-y-3 p-6 bg-indigo-50/50 dark:bg-indigo-900/10 rounded-3xl border border-indigo-100 dark:border-indigo-800 animate-fadeIn">
                        <label className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 uppercase ml-1">Qual dispositivo?</label>
                        <select required value={outroDispositivo} onChange={e => setOutroDispositivo(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800 outline-none dark:text-white font-medium">
                          <option value="">Selecione...</option>
                          <option value="Cateter Nasal">Cateter Nasal</option>
                          <option value="Máscara Facial">Máscara Facial (Hudson/Reservatório)</option>
                          <option value="VNI">VNI (CPAP/BiPAP)</option>
                          <option value="CAFN">Cânula de Alto Fluxo (CAFN)</option>
                          <option value="TQT em Ar Ambiente">TQT em Ar Ambiente</option>
                          <option value="TQT com O2">TQT com O2</option>
                        </select>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* CATEGORIA 4: HISTÓRIA PREGRESSA */}
            <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-8 border border-slate-200 dark:border-slate-700 shadow-sm">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-900/20 text-amber-500 flex items-center justify-center">
                  <i className="fas fa-history"></i>
                </div>
                <h3 className="font-display font-bold text-xl text-slate-700 dark:text-slate-100">História Pregressa</h3>
              </div>
              
              <div className="space-y-6">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase ml-1">Diagnóstico Principal</label>
                  <textarea required value={diagnostico} onChange={e => setDiagnostico(e.target.value)} rows={3} className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-amber-500 outline-none dark:text-white font-medium resize-none" placeholder="Descreva o motivo da internação..."></textarea>
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase ml-1">Comorbidades</label>
                  <textarea value={comorbidades} onChange={e => setComorbidades(e.target.value)} rows={2} className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-amber-500 outline-none dark:text-white font-medium resize-none" placeholder="Antecedentes patológicos, alergias, prematuridade, etc..."></textarea>
                </div>
              </div>
            </div>

            {errorMsg && (
              <div className="p-4 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-2xl font-bold flex items-center gap-3 animate-wiggle">
                <i className="fas fa-exclamation-triangle"></i>
                {errorMsg}
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex items-center justify-end gap-4">
              <button 
                type="button" 
                onClick={onBack}
                className="px-8 py-4 rounded-2xl font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700 transition-all"
              >
                Descartar
              </button>
              <button 
                type="submit"
                disabled={isSubmitting || isVM === null}
                className="px-12 py-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-bold shadow-xl shadow-indigo-200 dark:shadow-none flex items-center gap-3 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
              >
                {isSubmitting ? (
                  <><i className="fas fa-circle-notch fa-spin"></i> Salvando...</>
                ) : (
                  <><i className="fas fa-save"></i> {editingId ? 'Atualizar Dados' : 'Finalizar Admissão'}</>
                )}
              </button>
            </div>
          </form>
        )
      ) : (
        /* TELA DE PESQUISA (Apenas para Usuários/Admin) */
        <div className="space-y-6 pb-24 animate-fadeIn">
          <div className="bg-white dark:bg-slate-800 p-8 rounded-[2.5rem] border border-slate-200 dark:border-slate-700 shadow-sm">
            <div className="relative mb-8">
              <i className="fas fa-search absolute left-5 top-1/2 -translate-y-1/2 text-slate-400"></i>
              <input 
                type="text" 
                placeholder="Buscar paciente pelo nome..." 
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-14 pr-6 py-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-2xl text-sm outline-none focus:ring-2 focus:ring-indigo-500 transition-all font-medium"
              />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100 dark:border-slate-700">
                    <th className="px-4 py-4">Paciente</th>
                    <th className="px-4 py-4">Posto / Leito</th>
                    <th className="px-4 py-4">Suporte</th>
                    <th className="px-4 py-4">Data Adm.</th>
                    <th className="px-4 py-4 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
                  {isLoadingList ? (
                    <tr>
                      <td colSpan={5} className="py-20 text-center">
                        <i className="fas fa-circle-notch fa-spin text-3xl text-indigo-500"></i>
                      </td>
                    </tr>
                  ) : admissionsList.length > 0 ? (
                    admissionsList.map((adm) => (
                      <tr key={adm.id} className="group hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors">
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-4">
                            <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 flex items-center justify-center font-bold text-sm">
                              <i className="fas fa-user"></i>
                            </div>
                            <div>
                              <p className="font-bold text-base dark:text-white leading-tight">{adm.patient_name}</p>
                              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">{adm.age} | {adm.gender === 'M' ? 'Masculino' : 'Feminino'}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                            Posto {adm.posto} - Leito {adm.leito}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex flex-col">
                            <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md w-fit ${adm.is_vm ? 'bg-cyan-100 text-cyan-600' : 'bg-emerald-100 text-emerald-600'}`}>
                              {adm.is_vm ? 'Em VM' : 'Espontânea'}
                            </span>
                            <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                              {adm.modo_ventilatorio || adm.other_device}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <span className="text-[10px] font-bold text-slate-400 uppercase">
                            {new Date(adm.created_at).toLocaleDateString('pt-BR')}
                          </span>
                        </td>
                        <td className="px-4 py-4 text-right">
                          <button 
                            onClick={() => setSelectedPatient(adm)}
                            className="w-10 h-10 rounded-xl bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 text-slate-400 hover:text-indigo-500 hover:shadow-md transition-all"
                          >
                            <i className="fas fa-eye"></i>
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={5} className="py-20 text-center text-slate-400 font-medium italic">
                        Nenhum paciente encontrado no banco de dados.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdmissionsView;
