
import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { saveAdmission, fetchAdmissions, updateAdmission } from '../services/api';
import { UserProfile } from '../types';

interface Props {
  onBack: () => void;
  userRole?: 'admin' | 'user';
  currentUser?: UserProfile | null;
  url?: string;
}

// Tabela P50 (Peso Ideal por Altura) - Referência simplificada baseada em CDC/OMS
const HEIGHT_TO_WEIGHT_DATA = [
  { h: 45, w: 2.5 }, { h: 50, w: 3.4 }, { h: 55, w: 4.5 }, { h: 60, w: 5.5 },
  { h: 65, w: 7.0 }, { h: 70, w: 8.5 }, { h: 75, w: 9.5 }, { h: 80, w: 10.5 },
  { h: 85, w: 12.0 }, { h: 90, w: 13.0 }, { h: 95, w: 14.5 }, { h: 100, w: 16.0 },
  { h: 105, w: 17.5 }, { h: 110, w: 19.0 }, { h: 115, w: 21.0 }, { h: 120, w: 23.5 },
  { h: 125, w: 26.0 }, { h: 130, w: 29.0 }, { h: 135, w: 32.5 }, { h: 140, w: 36.5 },
  { h: 145, w: 41.0 }, { h: 150, w: 45.0 }, { h: 155, w: 50.0 }, { h: 160, w: 55.0 },
  { h: 165, w: 60.0 }, { h: 170, w: 65.0 }, { h: 175, w: 70.0 }, { h: 180, w: 75.0 }
];

const getIdealWeight = (heightCm: number): number | null => {
  if (!heightCm || heightCm < 45 || heightCm > 185) return null;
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

const AdmissionsView: React.FC<Props> = ({ onBack, userRole, currentUser }) => {
  const [activeTab, setActiveTab] = useState<'form' | 'search'>('form');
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
  const [birthDate, setBirthDate] = useState('');
  const [height, setHeight] = useState('');
  const [gender, setGender] = useState('');
  const [fssScore, setFssScore] = useState('');
  const [mrcScore, setMrcScore] = useState('');
  const [isVM, setIsVM] = useState<boolean | null>(null);
  const [modoVentilatorio, setModoVentilatorio] = useState('');
  const [dataIntubacao, setDataIntubacao] = useState('');
  const [rimaLabial, setRimaLabial] = useState('');
  const [ettNumber, setEttNumber] = useState('');
  const [hasCuff, setHasCuff] = useState<boolean | null>(null);
  const [hasOtherDevice, setHasOtherDevice] = useState<boolean | null>(null);
  const [outroDispositivo, setOutroDispositivo] = useState('');
  const [diagnostico, setDiagnostico] = useState('');
  const [comorbidades, setComorbidades] = useState('');

  const calculatedAge = useMemo(() => calculateAgeString(birthDate), [birthDate]);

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
    if (!editingId) setLeito('');
  }, [posto]);

  useEffect(() => {
    if (activeTab === 'search') loadAdmissions();
  }, [activeTab, searchQuery]);

  const loadAdmissions = async () => {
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
    setBirthDate('');
    setHeight('');
    setGender('');
    setFssScore('');
    setMrcScore('');
    setIsVM(null);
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
  };

  const handleEditPatient = (patient: any) => {
      setEditingId(patient.id);
      setPatientName(patient.patient_name);
      setPosto(patient.posto);
      setLeito(patient.leito);
      setBirthDate(patient.birth_date || '');
      setHeight(String(patient.height_cm));
      setGender(patient.gender);
      setFssScore(String(patient.fss_score || ''));
      setMrcScore(String(patient.mrc_score || ''));
      setIsVM(patient.is_vm);
      
      if (patient.is_vm) {
          setModoVentilatorio(patient.modo_ventilatorio || '');
          setDataIntubacao(patient.data_intubacao || '');
          setRimaLabial(String(patient.rima_labial || ''));
          setEttNumber(String(patient.ett_number || ''));
          setHasCuff(patient.has_cuff);
          setHasOtherDevice(null);
      } else {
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
      
      setSelectedPatient(null);
      setActiveTab('form');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMsg(null);

    const admissionPayload = {
      patient_name: patientName,
      posto,
      leito,
      birth_date: birthDate,
      age: calculatedAge,
      height_cm: parseFloat(height),
      gender,
      fss_score: parseInt(fssScore),
      mrc_score: parseInt(mrcScore),
      is_vm: isVM,
      modo_ventilatorio: isVM ? modoVentilatorio : null,
      data_intubacao: isVM ? dataIntubacao : null,
      rima_labial: isVM ? parseFloat(rimaLabial) : null,
      ett_number: isVM ? parseFloat(ettNumber) : null,
      has_cuff: isVM ? hasCuff : null,
      other_device: (!isVM && hasOtherDevice) ? outroDispositivo : (isVM ? null : 'Ar Ambiente'),
      diagnostico,
      comorbidades,
      peso_ideal_estimado: calculationResults?.idealWeight || null,
      vc_ideal_6ml: calculationResults?.ml6 || null,
      vc_ideal_7ml: calculationResults?.ml7 || null,
      vc_ideal_8ml: calculationResults?.ml8 || null,
      created_by: currentUser?.id || null,
      creator_name: currentUser?.full_name || 'Desconhecido',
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
      {/* Modal de Detalhes do Paciente */}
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
                            <p>Tubo: № {selectedPatient.ett_number} | Rima: {selectedPatient.rima_labial}cm</p>
                            <p>Cuff: {selectedPatient.has_cuff ? 'SIM' : 'NÃO'}</p>
                          </>
                        ) : (
                          <p>Suporte: {selectedPatient.other_device}</p>
                        )}
                      </div>
                    </div>
                    {selectedPatient.peso_ideal_estimado && (
                      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-cyan-100 dark:border-cyan-800 flex flex-col justify-center text-center">
                        <p className="text-[9px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1 font-sans">VC Ideal (Protetivo)</p>
                        <div className="flex justify-around items-baseline">
                          <div><span className="text-lg font-bold text-cyan-600">{selectedPatient.vc_ideal_6ml}</span><span className="text-[8px] ml-0.5 dark:text-slate-400">mL(6)</span></div>
                          <div className="h-4 w-px bg-slate-100 dark:bg-slate-800"></div>
                          <div><span className="text-lg font-bold text-cyan-600">{selectedPatient.vc_ideal_7ml}</span><span className="text-[8px] ml-0.5 dark:text-slate-400">mL(7)</span></div>
                          <div className="h-4 w-px bg-slate-100 dark:bg-slate-800"></div>
                          <div><span className="text-lg font-bold text-cyan-600">{selectedPatient.vc_ideal_8ml}</span><span className="text-[8px] ml-0.5 dark:text-slate-400">mL(8)</span></div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-4">
                  <h4 className="text-xs font-black text-slate-500 dark:text-slate-400 uppercase tracking-[0.2em] flex items-center gap-2 font-sans">
                    <i className="fas fa-child text-emerald-500"></i> Funcionalidade (FSS)
                  </h4>
                  <div className="p-4 rounded-3xl bg-emerald-50/30 dark:bg-emerald-900/10 border border-emerald-100 dark:border-emerald-800/50">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300 font-sans">Score FSS</span>
                      <span className="text-xl font-display font-bold text-emerald-600">{selectedPatient.fss_score}/30</span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${(selectedPatient.fss_score / 30) * 100}%` }}></div>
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

      {/* Header Form */}
      <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4 px-2">
        <div className="flex items-center gap-4">
          <button 
            type="button"
            onClick={onBack}
            className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400 transition-colors"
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

        <div className="flex bg-slate-200 dark:bg-slate-800 p-1.5 rounded-2xl w-full md:w-auto self-start md:self-center">
          <button 
            onClick={() => { setActiveTab('form'); resetForm(); }}
            className={`flex-1 md:w-40 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${activeTab === 'form' ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'}`}
          >
            <i className="fas fa-plus-circle"></i> Novo Registro
          </button>
          <button 
            onClick={() => setActiveTab('search')}
            className={`flex-1 md:w-40 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${activeTab === 'search' ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'}`}
          >
            <i className="fas fa-search"></i> Buscar
          </button>
        </div>
      </div>

      {activeTab === 'form' ? (
        <form onSubmit={handleSubmit} className="space-y-8 pb-24 font-sans">
          {/* IDENTIFICAÇÃO */}
          <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-8 border border-slate-200 dark:border-slate-700 shadow-sm">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-900/20 text-blue-500 dark:text-blue-400 flex items-center justify-center"><i className="fas fa-id-card"></i></div>
              <h3 className="font-display font-bold text-xl text-slate-800 dark:text-white">Identificação</h3>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="lg:col-span-2 space-y-1.5">
                <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase ml-1">Nome Completo</label>
                <input required value={patientName} onChange={e => setPatientName(e.target.value)} type="text" className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 font-bold" placeholder="Nome do paciente" />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase ml-1">Posto</label>
                <select required value={posto} onChange={e => setPosto(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none text-slate-800 dark:text-slate-100 font-bold">
                  <option value="">Selecione...</option>
                  <option value="A">Posto A</option>
                  <option value="B">Posto B</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase ml-1">Leito</label>
                <select required value={leito} onChange={e => setLeito(e.target.value)} disabled={!posto} className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none text-slate-800 dark:text-slate-100 disabled:opacity-50 font-bold">
                  <option value="">Leito</option>
                  {posto === 'A' && Array.from({length: 10}, (_, i) => String(i + 1)).map(n => <option key={n} value={n}>{n}</option>)}
                  {posto === 'B' && Array.from({length: 10}, (_, i) => String(i + 11)).map(n => <option key={n} value={n}>{n}</option>)}
                </select>
              </div>
              
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase ml-1">Data de Nascimento</label>
                <input required type="date" value={birthDate} onChange={e => setBirthDate(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none text-slate-800 dark:text-slate-100 font-bold" />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase ml-1">Idade (Calculada)</label>
                <input readOnly value={calculatedAge} className="w-full px-4 py-3 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold" placeholder="Auto..." />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 uppercase ml-1">Altura Real (cm)</label>
                <input required type="number" step="0.1" value={height} onChange={e => setHeight(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-indigo-50/50 dark:bg-slate-900 border border-indigo-200 dark:border-indigo-900 focus:ring-2 focus:ring-indigo-500 outline-none font-bold text-slate-800 dark:text-slate-100" placeholder="Ex: 110" />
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

            {/* Resultado do Peso Predito */}
            {calculationResults && (
              <div className="mt-8 p-6 bg-gradient-to-r from-indigo-500 to-blue-600 rounded-3xl text-white shadow-lg animate-fadeIn">
                <div className="flex flex-col md:flex-row items-center justify-between gap-6">
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-2xl bg-white/20 flex items-center justify-center text-3xl"><i className="fas fa-weight"></i></div>
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest opacity-80">Peso Predito p/ Altura (P50)</p>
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

          {/* AVALIAÇÃO MOTORA (FSS) */}
          <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-8 border border-slate-200 dark:border-slate-700 shadow-sm">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 text-emerald-500 dark:text-emerald-400 flex items-center justify-center"><i className="fas fa-child"></i></div>
              <h3 className="font-display font-bold text-xl text-slate-800 dark:text-white">Avaliação Funcional (FSS)</h3>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-3">
                <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase ml-1">Pediatric Functional Status Scale (FSS)</label>
                <select required value={fssScore} onChange={e => setFssScore(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none focus:ring-2 focus:ring-emerald-500 font-bold text-slate-800 dark:text-slate-100">
                  <option value="">Selecione o Score Total (6-30)</option>
                  {Array.from({ length: 25 }, (_, i) => i + 6).map(val => (
                     <option key={val} value={val}>{val} pontos {val === 6 ? '(Normal)' : val >= 25 ? '(Disfunção Grave)' : ''}</option>
                  ))}
                </select>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 italic">Domínios: Mental, Sensorial, Comunicação, Motora, Alimentação e Respiratória.</p>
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

          {/* AVALIAÇÃO RESPIRATÓRIA */}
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
                  <button type="button" onClick={() => { setIsVM(false); setHasOtherDevice(null); }} className={`flex-1 py-4 rounded-2xl font-bold border-2 transition-all ${isVM === false ? 'bg-slate-800 border-slate-800 text-white' : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'}`}>NÃO</button>
                </div>
              </div>

              {isVM === true && (
                <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-6 p-8 bg-cyan-50/50 dark:bg-cyan-900/10 rounded-3xl border border-cyan-100 dark:border-cyan-800 animate-fadeIn">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-cyan-700 dark:text-cyan-400 uppercase ml-1">Modo</label>
                    <select required value={modoVentilatorio} onChange={e => setModoVentilatorio(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-white dark:bg-slate-900 border border-cyan-200 dark:border-cyan-800 outline-none font-bold text-slate-800 dark:text-slate-100">
                      <option value="">...</option>
                      <option value="PCV">PCV</option><option value="VCV">VCV</option><option value="PSV">PSV</option><option value="SIMV">SIMV</option><option value="PRVC">PRVC</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-cyan-700 dark:text-cyan-400 uppercase ml-1">Data IOT</label>
                    <input required value={dataIntubacao} onChange={e => setDataIntubacao(e.target.value)} type="date" className="w-full px-4 py-3 rounded-xl bg-white dark:bg-slate-900 border border-cyan-200 dark:border-cyan-800 outline-none text-slate-800 dark:text-slate-100" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-cyan-700 dark:text-cyan-400 uppercase ml-1">№ TOT</label>
                    <input required value={ettNumber} onChange={e => setEttNumber(e.target.value)} type="number" step="0.5" className="w-full px-4 py-3 rounded-xl bg-white dark:bg-slate-900 border border-cyan-200 dark:border-cyan-800 outline-none font-bold text-slate-800 dark:text-slate-100" placeholder="№" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-cyan-700 dark:text-cyan-400 uppercase ml-1">Rima (cm)</label>
                    <input required value={rimaLabial} onChange={e => setRimaLabial(e.target.value)} type="number" step="0.5" className="w-full px-4 py-3 rounded-xl bg-white dark:bg-slate-900 border border-cyan-200 dark:border-cyan-800 outline-none font-bold text-slate-800 dark:text-slate-100" placeholder="cm" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-cyan-700 dark:text-cyan-400 uppercase ml-1">Cuff</label>
                    <div className="flex gap-1">
                      <button type="button" onClick={() => setHasCuff(true)} className={`flex-1 py-3 rounded-lg text-[9px] font-black border transition-all ${hasCuff === true ? 'bg-cyan-600 text-white' : 'bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'}`}>SIM</button>
                      <button type="button" onClick={() => setHasCuff(false)} className={`flex-1 py-3 rounded-lg text-[9px] font-black border transition-all ${hasCuff === false ? 'bg-slate-800 dark:bg-slate-700 text-white' : 'bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'}`}>NÃO</button>
                    </div>
                  </div>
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
                      <select required value={outroDispositivo} onChange={e => setOutroDispositivo(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800 outline-none text-slate-800 dark:text-slate-100 font-bold">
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
                <textarea required value={diagnostico} onChange={e => setDiagnostico(e.target.value)} rows={3} className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none resize-none text-slate-800 dark:text-slate-100 font-bold placeholder:text-slate-400 dark:placeholder:text-slate-500" placeholder="Motivo da internação..." />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase ml-1">Comorbidades</label>
                <textarea value={comorbidades} onChange={e => setComorbidades(e.target.value)} rows={2} className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none resize-none text-slate-800 dark:text-slate-100 font-bold placeholder:text-slate-400 dark:placeholder:text-slate-500" placeholder="Antecedentes..." />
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
            <div className="relative mb-8">
              <i className="fas fa-search absolute left-5 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400"></i>
              <input type="text" placeholder="Buscar paciente..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="w-full pl-14 pr-6 py-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-500 transition-all text-slate-800 dark:text-slate-100 font-bold" />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest border-b border-slate-100 dark:border-slate-700">
                    <th className="px-4 py-4">Paciente</th>
                    <th className="px-4 py-4">Posto / Leito</th>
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
                        <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md ${adm.is_vm ? 'bg-cyan-100 text-cyan-600' : 'bg-emerald-100 text-emerald-600'}`}>
                          {adm.is_vm ? (adm.modo_ventilatorio || 'VM') : (adm.other_device || 'AA')}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-right">
                        <button onClick={() => setSelectedPatient(adm)} className="w-10 h-10 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:shadow-md transition-all">
                          <i className="fas fa-eye"></i>
                        </button>
                      </td>
                    </tr>
                  )) : <tr><td colSpan={4} className="py-20 text-center text-slate-500 dark:text-slate-400 italic font-bold">Nenhum registro encontrado.</td></tr>}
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
