
import React, { useState, useMemo } from 'react';
import { saveAdmission } from '../services/api';

interface Props {
  onBack: () => void;
  url?: string;
}

// Tabela simplificada de Altura (cm) x Peso Ideal (kg) - Percentil 50 OMS/CDC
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

const AdmissionsView: React.FC<Props> = ({ onBack }) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  
  // --- FORM STATES ---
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
    if (isNaN(h)) return null;
    const idealW = getIdealWeight(h);
    if (!idealW) return null;
    return {
      idealWeight: idealW,
      ml6: Math.round(idealW * 6),
      ml7: Math.round(idealW * 7),
      ml8: Math.round(idealW * 8)
    };
  }, [height]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMsg(null);

    // Sanitização para evitar NaN
    const parseNum = (val: string) => {
      const parsed = parseFloat(val);
      return isNaN(parsed) ? null : parsed;
    };

    const parseI = (val: string) => {
      const parsed = parseInt(val);
      return isNaN(parsed) ? null : parsed;
    };

    const admissionPayload = {
      patient_name: patientName,
      posto,
      leito,
      age,
      height_cm: parseNum(height),
      weight_kg: parseNum(weight),
      gender,
      ims_score: parseI(imsScore),
      mrc_score: parseI(mrcScore),
      is_vm: isVM,
      modo_ventilatorio: isVM ? modoVentilatorio : null,
      data_intubacao: (isVM && dataIntubacao) ? dataIntubacao : null,
      rima_labial: isVM ? parseNum(rimaLabial) : null,
      other_device: (!isVM && hasOtherDevice) ? outroDispositivo : (isVM ? null : 'Ar Ambiente'),
      diagnostico,
      comorbidades,
      peso_ideal_estimado: calculationResults?.idealWeight || null,
      vc_ideal_6ml: calculationResults?.ml6 || null,
      vc_ideal_7ml: calculationResults?.ml7 || null,
      vc_ideal_8ml: calculationResults?.ml8 || null,
      created_at: new Date().toISOString()
    };

    try {
      await saveAdmission(admissionPayload);
      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
        onBack();
      }, 2000);
    } catch (err: any) {
      console.error("ERRO SUPABASE DETALHADO:", err);
      // Se o erro tiver uma mensagem específica do Supabase (ex: "column not found"), mostre ao usuário
      const msg = err.message || "Erro desconhecido. Verifique as colunas do banco.";
      setErrorMsg(`Falha ao salvar: ${msg}`);
      setIsSubmitting(false);
    }
  };

  if (success) {
    return (
      <div className="flex flex-col items-center justify-center h-full py-20 animate-fadeIn">
        <div className="w-24 h-24 bg-emerald-100 dark:bg-emerald-900/30 rounded-full flex items-center justify-center text-emerald-500 text-4xl mb-6 shadow-lg shadow-emerald-200 dark:shadow-none">
          <i className="fas fa-check"></i>
        </div>
        <h2 className="text-3xl font-display font-bold text-slate-800 dark:text-white mb-2">Admissão Concluída!</h2>
        <p className="text-slate-500 dark:text-slate-400 font-medium">Paciente registrado com sucesso no banco de dados.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full animate-fadeIn">
      <div className="flex items-center justify-between mb-8 px-2">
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
              Admissão de Paciente
            </h2>
            <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-2">
              Avaliação Inicial de Fisioterapia
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-8 pb-24">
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
              <input required value={patientName} onChange={e => setPatientName(e.target.value)} type="text" className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-indigo-500 outline-none dark:text-white font-medium" />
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
              <input required value={leito} onChange={e => setLeito(e.target.value)} type="text" className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-indigo-500 outline-none dark:text-white font-bold" placeholder="Ex: 05A" />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase ml-1">Idade</label>
              <input required value={age} onChange={e => setAge(e.target.value)} type="text" className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-indigo-500 outline-none dark:text-white font-medium" />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-indigo-500 dark:text-indigo-400 uppercase ml-1">Altura (cm)</label>
              <input required type="number" step="0.1" value={height} onChange={e => setHeight(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-indigo-50/50 dark:bg-slate-900 border border-indigo-200 dark:border-indigo-900 focus:ring-2 focus:ring-indigo-500 outline-none dark:text-white font-bold" />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase ml-1">Peso Atual (kg)</label>
              <input required type="number" step="0.01" value={weight} onChange={e => setWeight(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-indigo-500 outline-none dark:text-white font-bold" />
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

        {/* MOTORA */}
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
              <select required value={imsScore} onChange={e => setImsScore(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none dark:text-white font-medium">
                <option value="">Selecione...</option>
                {Array.from({ length: 11 }, (_, i) => i).map(val => (
                  <option key={val} value={val}>{val}</option>
                ))}
              </select>
            </div>
            <div className="space-y-3">
              <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase ml-1">Força Muscular (MRC Score)</label>
              <select required value={mrcScore} onChange={e => setMrcScore(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none dark:text-white font-medium">
                <option value="">Selecione...</option>
                {Array.from({ length: 13 }, (_, i) => i * 5).map(val => (
                   <option key={val} value={val}>{val} pontos</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* RESPIRATORIA */}
        <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-8 border border-slate-200 dark:border-slate-700 shadow-sm">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-cyan-50 dark:bg-cyan-900/20 text-cyan-500 flex items-center justify-center">
              <i className="fas fa-lungs"></i>
            </div>
            <h3 className="font-display font-bold text-xl text-slate-700 dark:text-slate-100">Avaliação Respiratória</h3>
          </div>
          <div className="space-y-8">
            <div className="p-6 bg-indigo-50/30 dark:bg-slate-900/50 rounded-3xl border border-indigo-100 dark:border-indigo-900">
               <span className="text-xs font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-widest">VC Protetor Predito</span>
               {calculationResults ? (
                 <div className="grid grid-cols-3 gap-4 mt-4">
                    <div className="bg-white dark:bg-slate-800 p-3 rounded-2xl text-center"><span className="block text-[10px] text-slate-400 font-bold uppercase">6ml/kg</span><span className="text-lg font-bold text-indigo-500">{calculationResults.ml6}</span></div>
                    <div className="bg-white dark:bg-slate-800 p-3 rounded-2xl text-center border-2 border-indigo-500/20"><span className="block text-[10px] text-slate-400 font-bold uppercase">7ml/kg</span><span className="text-lg font-bold text-indigo-500">{calculationResults.ml7}</span></div>
                    <div className="bg-white dark:bg-slate-800 p-3 rounded-2xl text-center"><span className="block text-[10px] text-slate-400 font-bold uppercase">8ml/kg</span><span className="text-lg font-bold text-indigo-500">{calculationResults.ml8}</span></div>
                 </div>
               ) : <p className="text-xs text-slate-400 italic mt-2">Insira a altura para calcular.</p>}
            </div>

            <div className="space-y-4">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase block">Ventilação Mecânica Invasiva?</label>
              <div className="flex gap-4">
                <button type="button" onClick={() => {setIsVM(true); setHasOtherDevice(null);}} className={`flex-1 py-4 rounded-2xl font-bold transition-all border-2 ${isVM === true ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-slate-50 dark:bg-slate-900 text-slate-400'}`}>SIM</button>
                <button type="button" onClick={() => {setIsVM(false); setHasOtherDevice(null);}} className={`flex-1 py-4 rounded-2xl font-bold transition-all border-2 ${isVM === false ? 'bg-slate-800 border-slate-800 text-white' : 'bg-slate-50 dark:bg-slate-900 text-slate-400'}`}>NÃO</button>
              </div>
            </div>

            {isVM && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 p-6 bg-cyan-50/30 dark:bg-slate-900/50 rounded-3xl border border-cyan-100">
                <input required value={modoVentilatorio} onChange={e => setModoVentilatorio(e.target.value)} placeholder="Modo (PCV/VCV)" className="p-3 rounded-xl border dark:bg-slate-800 dark:text-white" />
                <input required type="date" value={dataIntubacao} onChange={e => setDataIntubacao(e.target.value)} className="p-3 rounded-xl border dark:bg-slate-800 dark:text-white" />
                <input required type="number" step="0.5" value={rimaLabial} onChange={e => setRimaLabial(e.target.value)} placeholder="Rima (cm)" className="p-3 rounded-xl border dark:bg-slate-800 dark:text-white" />
              </div>
            )}
            
            {isVM === false && (
              <div className="space-y-4 p-6 bg-indigo-50/30 dark:bg-slate-900/50 rounded-3xl border border-indigo-100">
                <label className="text-xs font-bold text-slate-400 uppercase">Suporte de O2:</label>
                <select value={outroDispositivo} onChange={e => setOutroDispositivo(e.target.value)} className="w-full p-3 rounded-xl border dark:bg-slate-800 dark:text-white">
                  <option value="Ar Ambiente">Ar Ambiente</option>
                  <option value="Cateter Nasal">Cateter Nasal</option>
                  <option value="VNI">VNI</option>
                  <option value="CAFN">CAFN</option>
                </select>
              </div>
            )}
          </div>
        </div>

        {/* HISTORIA */}
        <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-8 border border-slate-200 dark:border-slate-700 shadow-sm">
          <div className="space-y-6">
            <textarea required value={diagnostico} onChange={e => setDiagnostico(e.target.value)} rows={3} className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border dark:text-white outline-none" placeholder="Diagnóstico Principal"></textarea>
            <textarea value={comorbidades} onChange={e => setComorbidades(e.target.value)} rows={2} className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border dark:text-white outline-none" placeholder="Comorbidades"></textarea>
          </div>
        </div>

        {errorMsg && (
          <div className="p-4 bg-red-50 text-red-600 rounded-2xl font-bold flex flex-col gap-1">
            <div className="flex items-center gap-2"><i className="fas fa-exclamation-triangle"></i> ERRO NO REGISTRO</div>
            <div className="text-[10px] font-mono break-all">{errorMsg}</div>
          </div>
        )}

        <div className="flex items-center justify-end gap-4">
          <button type="button" onClick={onBack} className="px-8 py-4 font-bold text-slate-500">Voltar</button>
          <button type="submit" disabled={isSubmitting || isVM === null} className="px-12 py-4 bg-indigo-600 text-white rounded-2xl font-bold disabled:opacity-30">
            {isSubmitting ? "Gravando..." : "Salvar Admissão"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default AdmissionsView;
